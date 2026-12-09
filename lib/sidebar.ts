import { HOME_ORG_SLUG, myOrgs } from "./data";
import { ensureBuiltinsCopied } from "./builtins";
import { createClient, getUser, isAdminEmail, supabaseConfigured } from "./supabase/server";
import type { SideEvent, SideOrg } from "@/components/manage/ManageSidebar";

/**
 * What the left menu needs, in the hub and the admin alike: the organizations this person
 * runs (for the Admin hub section), their events, and their home organization.
 */
export async function sidebarData(): Promise<{ orgs: SideOrg[]; events: SideEvent[]; home: { slug: string; name: string }; siteAdmin: boolean }> {
  const fallback = { slug: HOME_ORG_SLUG, name: "FaithTech LA" };
  if (!supabaseConfigured()) return { orgs: [], events: [], home: fallback, siteAdmin: false };
  const [user, orgs] = await Promise.all([getUser(), myOrgs()]);
  const supabase = await createClient();
  let events: SideEvent[] = [];
  if (orgs.length) {
    for (const o of orgs) if (o.builtins_imported === false) await ensureBuiltinsCopied(supabase, o);
    const { data } = await supabase.from("events").select("id,org_id,slug,title,starts_on").in("org_id", orgs.map((o) => o.id)).is("deleted_at", null).order("starts_on", { ascending: false });
    const slugOf = new Map(orgs.map((o) => [o.id, o.slug]));
    events = (data ?? []).map((e) => ({ id: e.id as string, org: slugOf.get(e.org_id as string) ?? "", slug: e.slug as string, title: e.title as string, starts_on: e.starts_on as string }));
  }
  let home = fallback;
  let siteAdmin = false;
  if (user) {
    const [{ data: m }, { data: profile }] = await Promise.all([
      supabase.from("org_members").select("organizations(slug,name)").eq("user_id", user.id).limit(1).maybeSingle(),
      supabase.from("profiles").select("roles").eq("id", user.id).maybeSingle(),
    ]);
    const o = (m as unknown as { organizations: { slug: string; name: string } | null } | null)?.organizations;
    if (o) home = o;
    siteAdmin = ((profile?.roles as string[] | undefined) ?? []).includes("admin") || isAdminEmail(user.email);
  }
  return {
    orgs: orgs.map((o) => ({ slug: o.slug, name: o.name, role: o.my_role, reporting: o.addons.includes("reporting") })),
    events,
    home,
    siteAdmin,
  };
}
