import { notFound } from "next/navigation";
import EventForm from "@/components/manage/EventForm";
import Notice from "@/components/hub/Notice";
import { copyEvent, deleteEvent } from "@/app/manage/actions";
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
      <nav className="chips settings-jump" aria-label="Jump to a section">
        {[["basics", "Details"], ["about", "About"], ["sections", "Sections"], ["agenda-block", "Agenda"], ["hosts", "Hosts"], ["links", "Slides and links"], ["survey", "Survey"]].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="chip">{label}</a>
        ))}
      </nav>
      <details className="block copy-event">
        <summary><strong>Use as a template</strong> <span className="soft small">Copy this event, with all its sections, to a new date.</span></summary>
        <form action={copyEvent} className="form">
          <input type="hidden" name="org_slug" value={org.slug} />
          <input type="hidden" name="event_id" value={event.id} />
          <div className="form two">
            <label>New date<input type="date" name="starts_on" required /></label>
            <label>Title for the copy<input name="title" defaultValue={event.title} maxLength={160} /></label>
          </div>
          <label className="inline"><input type="checkbox" name="copy_plan" defaultChecked /> Also copy the planning to-dos, budget, promotion plan and shopping list (reset to not started)</label>
          <p><button className="btn small">Make a copy</button></p>
        </form>
      </details>
      <EventForm detailsOutside org={org} event={event as EventRow} types={(types ?? []) as { id: string; name: string; features: FeatureKey[] }[]} team={team} members={members} />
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
