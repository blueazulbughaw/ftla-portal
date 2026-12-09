import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cleanOrgSlug } from "@/lib/slugs";
import { HOME_ORG_SLUG } from "@/lib/data";
import { isAdminEmail } from "@/lib/supabase/server";

/**
 * Someone who signed in without a community's invite link belongs to none, yet the site shows
 * them the home community. Make them a member of it, so the hub (prayer, directory) works for them.
 */
/** The site admin account: its email is in PLATFORM_OWNER_EMAILS, or it has the admin role. */
async function isSiteAdminUser(supabase: SupabaseClient, user: User): Promise<boolean> {
  if (isAdminEmail(user.email)) return true;
  const { data } = await supabase.from("profiles").select("roles").eq("id", user.id).maybeSingle();
  return ((data?.roles as string[] | undefined) ?? []).includes("admin");
}

export async function ensureCommunity(supabase: SupabaseClient, user: User): Promise<boolean> {
  // Site admins run the platform from /ch-admin and stay out of every community.
  if (await isSiteAdminUser(supabase, user)) return false;
  const { count, error } = await supabase.from("org_members").select("org_id", { count: "exact", head: true }).eq("user_id", user.id);
  if (error || (count ?? 0) > 0) return false;
  await supabase.rpc("join_org", { org_slug: HOME_ORG_SLUG });
  return true;
}

/**
 * Makes the person a member of the community they signed up through, and returns its slug.
 * The community comes from the form or cookie (same browser), else from their account, where
 * email sign-up keeps it so it still works when they confirm their email on another device.
 */
export async function joinPendingOrg(supabase: SupabaseClient, user: User | null, fromRequest?: unknown): Promise<string | null> {
  // The site admin account belongs to no community, even when it opens an invite link.
  if (user && (await isSiteAdminUser(supabase, user))) return null;
  const saved = cleanOrgSlug(user?.user_metadata?.join_org);
  const org = cleanOrgSlug(fromRequest) ?? saved;
  if (!org) {
    if (user) await ensureCommunity(supabase, user);
    return null;
  }
  await supabase.rpc("join_org", { org_slug: org });
  // Done once: clear it, so leaving the community later doesn't rejoin them at their next sign in.
  if (user?.user_metadata?.join_org) await supabase.auth.updateUser({ data: { join_org: null } });
  return org;
}

/** Where to go after signing in: the page they asked for, else the community they just joined, else the hub. */
export function afterSignIn(next: string, org: string | null): string {
  return next === "/hub" && org ? `/${org}` : next;
}
