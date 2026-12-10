import { notFound, redirect } from "next/navigation";
import EventPublic from "@/components/EventPublic";
import OrgTheme from "@/components/OrgTheme";
import { HOME_ORG_SLUG, findEventBySlugs } from "@/lib/data";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";
import type { MemberCard } from "@/components/PersonCards";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ org: string; event: string }> }) {
  const { org, event } = await params;
  const full = await findEventBySlugs(org, event);
  return full ? { title: full.event.title, description: full.event.summary } : {};
}

export default async function OrgEventPage({ params }: { params: Promise<{ org: string; event: string }> }) {
  const { org, event } = await params;
  const full = await findEventBySlugs(org, event);
  if (!full) {
    if (org === "faithtech-la") redirect(`/${HOME_ORG_SLUG}/events/${event}`);
    notFound();
  }
  // Photos and profile cards for the team, speakers, mentors and judges named on this event.
  let members: MemberCard[] | null = null;
  if (full.fromDb && supabaseConfigured()) {
    const { data, error } = await (await createClient()).rpc("event_people_cards", { event_id: full.key });
    if (!error) members = (data ?? []) as MemberCard[];
  }
  return (
    <>
      <OrgTheme theme={full.org.theme} addons={full.org.addons} />
      <EventPublic full={full} members={members} />
    </>
  );
}
