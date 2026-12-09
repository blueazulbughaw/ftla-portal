import { createClient, getUser, isAdminEmail } from "@/lib/supabase/server";

/**
 * Site admins run the whole Community Hub: their email is in PLATFORM_OWNER_EMAILS, or their account has the
 * admin role. Only they can start a new organization (for a new community leader).
 */
export async function isSiteAdmin(): Promise<boolean> {
  const user = await getUser();
  if (!user) return false;
  if (isAdminEmail(user.email)) return true;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("roles").eq("id", user.id).maybeSingle();
  return ((data?.roles as string[] | undefined) ?? []).includes("admin");
}

/**
 * The platform owner runs the Community Hub itself: add-ons, the Luma key, webhooks and other integrations.
 * Only the emails in PLATFORM_OWNER_EMAILS (comma separated); community owners and admins never see these.
 */
export async function isPlatformOwner(): Promise<boolean> {
  const user = await getUser();
  const email = user?.email?.trim().toLowerCase();
  if (!email) return false;
  return (process.env.PLATFORM_OWNER_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .includes(email);
}
