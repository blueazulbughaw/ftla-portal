import { notFound } from "next/navigation";
import EventForm from "@/components/manage/EventForm";
import Notice from "@/components/hub/Notice";
import { deleteEvent } from "@/app/manage/actions";
import { manageContext, orgMembers, orgTeam } from "@/lib/manage";
import type { EventRow } from "@/lib/data";
import type { FeatureKey } from "@/lib/features";

export default async function EditEvent({ params, searchParams }: { params: Promise<{ org: string; id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ org: slug, id }, { ok, error }] = await Promise.all([params, searchParams]);
  const { supabase, org } = await manageContext(slug);
  const [{ data: event }, { data: types }, team] = await Promise.all([
    supabase.from("events").select("*").eq("id", id).eq("org_id", org.id).maybeSingle(),
    supabase.from("event_types").select("id,name,features").eq("org_id", org.id).order("name"),
    orgTeam(supabase, org.id),
  ]);
  const members = await orgMembers(supabase, org.id);
  if (!event) notFound();
  return (
    <>
      <Notice ok={ok} error={error} />
      <EventForm titleOutside org={org} event={event as EventRow} types={(types ?? []) as { id: string; name: string; features: FeatureKey[] }[]} team={team} members={members} />
      {!event.deleted_at && (
        <details className="block danger" id="delete">
          <summary><strong>Delete this event</strong> <span className="soft small">Takes it off your public page and the hub. You can restore it later.</span></summary>
          <form action={deleteEvent} className="form">
            <input type="hidden" name="org_slug" value={org.slug} />
            <input type="hidden" name="event_id" value={event.id} />
            <input type="hidden" name="from" value="event" />
            <label className="inline"><input type="checkbox" name="confirm" value="yes" required /> Yes, delete &quot;{event.title}&quot;. It moves to Recently deleted, with its registrations and planning kept, until someone deletes it forever.</label>
            <p><button className="btn small">Delete event</button></p>
          </form>
        </details>
      )}
    </>
  );
}
