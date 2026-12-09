import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cleanOrgSlug } from "@/lib/slugs";

/**
 * Makes the person a member of the community they signed up through, and returns its slug.
 * The community comes from the form or cookie (same browser), else from their account, where
 * email sign-up keeps it so it still works when they confirm their email on another device.
 */
export async function joinPendingOrg(supabase: SupabaseClient, user: User | null, fromRequest?: unknown): Promise<string | null> {
  const saved = cleanOrgSlug(user?.user_metadata?.join_org);
  const org = cleanOrgSlug(fromRequest) ?? saved;
  if (!org) return null;
  await supabase.rpc("join_org", { org_slug: org });
  // Done once: clear it, so leaving the community later doesn't rejoin them at their next sign in.
  if (user?.user_metadata?.join_org) await supabase.auth.updateUser({ data: { join_org: null } });
  return org;
}

/** Where to go after signing in: the page they asked for, else the community they just joined, else the hub. */
export function afterSignIn(next: string, org: string | null): string {
  return next === "/hub" && org ? `/${org}` : next;
}
