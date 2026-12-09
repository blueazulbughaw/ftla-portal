import { ensureCommunity } from "@/lib/join";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createClient, getUser, isAdminEmail, supabaseConfigured } from "./supabase/server";
import { HUB_EVENT_COOKIE } from "./hub";
import { HOME_ORG_SLUG, allEvents, eventHref, upcoming, type FullEvent } from "./data";

export type Profile = {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  contact_email: string | null;
  phone: string | null;
  linkedin_url: string | null;
  website_url: string | null;
  meal_prefs: string[];
  roles: string[];
  share_token: string;
  share_name: boolean;
  share_photo: boolean;
  share_email: boolean;
  share_phone: boolean;
  share_linkedin: boolean;
  share_website: boolean;
  in_directory?: boolean;
  headline?: string | null;
  skills?: string[];
  interests?: string[];
  /** Sign-up questions, answered the first time they sign in. */
  region?: string | null;
  heard_from?: string | null;
};

/**
 * Everything a hub page needs: who is signed in, their profile, and which event the hub is showing.
 * Sends people to the sign-in page if they aren't signed in.
 */
export async function hubContext(nextPath = "/hub", eventKey?: string) {
  if (!supabaseConfigured()) redirect("/login");
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  const supabase = await createClient();
  const { data: profile, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  const chosenKey = (await cookies()).get(HUB_EVENT_COOKIE)?.value;
  const hubEvents = await hubEventList();
  // An event page (/hub/events/[key]) names its event. Other pages use the last one picked.
  const picked = eventKey ? hubEvents.find((e) => e.key === eventKey) : undefined;
  if (eventKey && !picked) notFound();
  const full = picked ?? hubEvents.find((e) => e.key === chosenKey) ?? upcoming(hubEvents)[0] ?? hubEvents[0];
  // No event has the attendee hub switched on yet: My Events explains that.
  if (!full) redirect("/hub/events");
  const roles: string[] = (profile as Profile | null)?.roles ?? ["attendee"];
  const isAdmin = roles.includes("admin") || isAdminEmail(user.email);
  // Site organizers, or the team of the organization running this event.
  let orgTeam = false;
  if (full.org.id) {
    const { data: m } = await supabase.from("org_members").select("role").eq("org_id", full.org.id).eq("user_id", user.id).maybeSingle();
    orgTeam = Boolean(m) && m?.role !== "member";
  }
  const isStaff = isAdmin || roles.includes("organizer") || orgTeam;
  return {
    supabase,
    user,
    profile: profile as Profile | null,
    /** True when the database tables from supabase/schema.sql haven't been created yet. */
    needsSetup: Boolean(error) || !profile,
    full,
    hubEvents,
    /** Saved schedules and announcements are stored under this id. */
    eventKey: full.key,
    event: full.event,
    hub: full.hub,
    features: full.features,
    publicHref: eventHref(full),
    roles,
    isAdmin,
    isStaff,
  };
}

export function displayName(p: Profile | null, email?: string | null): string {
  return p?.display_name || email?.split("@")[0] || "Friend";
}

/** Events that have the participant hub switched on, newest upcoming first. */
export async function hubEventList(): Promise<FullEvent[]> {
  const list = (await allEvents()).filter((e) => e.hubEnabled);
  const up = upcoming(list);
  const rest = list.filter((e) => !up.includes(e)).sort((a, b) => b.event.date.localeCompare(a.event.date));
  return [...up, ...rest];
}

/**
 * What the hub menu needs, without picking an event: who is signed in, which organization's
 * homepage to link to, and where their Admin Panel is (if they are on a team).
 */
export async function hubBasics(nextPath = "/hub") {
  if (!supabaseConfigured()) redirect("/login");
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  const supabase = await createClient();
  // The platform account has no member portal: it works from the Site admin.
  if (isAdminEmail(user.email)) redirect("/ch-admin");
  const { data: who } = await supabase.from("profiles").select("roles").eq("id", user.id).maybeSingle();
  if (((who?.roles as string[] | undefined) ?? []).includes("admin")) redirect("/ch-admin");
  // Everyone in the hub belongs to a community: the home one when they joined none.
  await ensureCommunity(supabase, user);
  const [{ data: profile, error }, { data: memberships }, hubEvents] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("org_members").select("role, organizations(slug,name)").eq("user_id", user.id),
    hubEventList(),
  ]);
  const mine = ((memberships ?? []) as unknown as { role: string; organizations: { slug: string; name: string } | null }[]).filter((m) => m.organizations);
  const teamOrgs = mine.filter((m) => m.role !== "member").map((m) => m.organizations!);
  const roles: string[] = (profile as Profile | null)?.roles ?? ["attendee"];
  const siteAdmin = roles.includes("admin") || isAdminEmail(user.email);
  // The organization they joined, else the one running the hub's events, else FaithTech LA.
  const home = mine[0]?.organizations ?? (hubEvents[0] ? { slug: hubEvents[0].org.slug, name: hubEvents[0].org.name } : { slug: HOME_ORG_SLUG, name: "FaithTech LA" });
  const adminHref = teamOrgs.length === 1 ? `/${teamOrgs[0].slug}/admin` : teamOrgs.length > 1 ? "/manage" : siteAdmin ? "/manage" : null;
  return {
    user,
    supabase,
    profile: profile as Profile | null,
    needsSetup: Boolean(error) || !profile,
    hubEvents,
    home,
    adminHref,
  };
}
