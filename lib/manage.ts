import { notFound, redirect } from "next/navigation";
import { createClient, getUser, supabaseConfigured } from "./supabase/server";
import type { Org } from "./data";
import { ensureBuiltinsCopied } from "./builtins";

/** Loads an organization for its management pages. Only its team gets in. */
export async function manageContext(orgSlug: string) {
  if (!supabaseConfigured()) redirect("/login");
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/${orgSlug}/admin`)}`);
  const supabase = await createClient();
  const { data: org } = await supabase.from("organizations").select("*").eq("slug", orgSlug).maybeSingle();
  if (!org) notFound();
  const { data: me } = await supabase.from("org_members").select("role").eq("org_id", org.id).eq("user_id", user.id).maybeSingle();
  const { data: profile } = await supabase.from("profiles").select("roles").eq("id", user.id).maybeSingle();
  const siteAdmin = ((profile?.roles as string[] | undefined) ?? []).includes("admin");
  // Only the community's own admins and leads. Site admins don't manage communities from inside.
  if (!me || me.role === "member") redirect(`/${orgSlug}`);
  const role = me.role as string;
  // FaithTech LA's built-in events (like DevFest) become ordinary, removable events the first time.
  if ((org as Org).builtins_imported === false) {
    await ensureBuiltinsCopied(supabase, org as Org);
    (org as Org).builtins_imported = true;
  }
  return {
    user,
    supabase,
    org: org as Org,
    role,
    isOrgAdmin: role === "owner" || role === "admin",
    siteAdmin,
    hasAddon: (a: string) => (org as Org).addons.includes(a),
  };
}

type Client = Awaited<ReturnType<typeof createClient>>;
export type Named = { id: string; name: string };

/** An organization's chapters and series, for the pickers on the event and resource forms. */
export async function orgLists(supabase: Client, orgId: string) {
  const [{ data: chapters }, { data: series }] = await Promise.all([
    supabase.from("chapters").select("id,name,city,slug").eq("org_id", orgId).order("name"),
    supabase.from("series").select("id,name,slug,description,chapter_id").eq("org_id", orgId).order("name"),
  ]);
  return {
    chapters: (chapters ?? []) as (Named & { city: string; slug: string })[],
    series: (series ?? []) as (Named & { slug: string; description: string; chapter_id: string | null })[],
  };
}

/** The organization's team (admins and organizers), for picking event hosts. */
export async function orgTeam(supabase: Awaited<ReturnType<typeof createClient>>, orgId: string) {
  const { data } = await supabase.rpc("org_people", { o: orgId });
  return ((data ?? []) as { user_id: string; role: string; display_name: string | null; email: string | null }[])
    .filter((p) => p.role !== "member")
    .map((p) => ({ id: p.user_id, name: p.display_name || (p.email ?? "").split("@")[0], role: p.role }));
}

/** The community's leads (ticked Lead in Members & Roles), by name, for pickers like a to-do's Assigned to. */
export async function orgLeads(supabase: Awaited<ReturnType<typeof createClient>>, orgId: string): Promise<string[]> {
  const { data } = await supabase.rpc("org_people", { o: orgId });
  return ((data ?? []) as { role: string; organizer?: boolean | null; display_name: string | null; email: string | null }[])
    .filter((p) => p.organizer ?? p.role === "organizer")
    .map((p) => p.display_name || (p.email ?? "").split("@")[0])
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}

/** Everyone in a community (members and team), for pickers like mentors and judges. */
export async function orgMembers(supabase: Awaited<ReturnType<typeof createClient>>, orgId: string) {
  const { data } = await supabase.rpc("org_people", { o: orgId });
  return ((data ?? []) as { user_id: string; display_name: string | null; email: string | null }[])
    .map((p) => ({ id: p.user_id, name: p.display_name || (p.email ?? "").split("@")[0] }))
    .filter((p) => p.name)
    .sort((a, b) => a.name.localeCompare(b.name));
}
