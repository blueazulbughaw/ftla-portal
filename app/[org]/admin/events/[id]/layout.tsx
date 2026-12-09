import { notFound } from "next/navigation";
import EventTabs from "@/components/manage/EventTabs";
import EventDetailsCard from "@/components/manage/EventDetailsCard";
import { manageContext } from "@/lib/manage";
import { restoreEvent } from "@/app/manage/actions";

// Every event's admin pages share its tabs, a link to its public page, and a note while it is a draft or deleted.
export default async function EventAdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const { supabase, org } = await manageContext(slug);
  const { data: event } = await supabase.from("events").select("id,slug,title,starts_on,time_text,place,address,price,published,deleted_at,status:details->>status,status_note:details->>statusNote").eq("id", id).eq("org_id", org.id).maybeSingle();
  if (!event) notFound();
  return (
    <div className="event-admin">
      {/* Which event this is, on every tab: its name, date, time and place, editable right here. */}
      <EventDetailsCard event={event} orgSlug={org.slug} base={`/${org.slug}/admin/events/${id}`} />
      {event.deleted_at && (
        <form action={restoreEvent} className="notice row">
          <input type="hidden" name="org_slug" value={org.slug} />
          <input type="hidden" name="event_id" value={event.id} />
          <span>This event is in Recently deleted, so nobody outside your team can see it.</span>
          <button className="btn small">Restore it</button>
        </form>
      )}
      {/* No heading: the event's name is in the page itself. Its tabs, and a link to see its public page. */}
      <div className="event-tabs-row">
        <EventTabs base={`/${org.slug}/admin/events/${id}`} reporting={org.addons.includes("reporting")} />
        <a href={`/${org.slug}/events/${event.slug}`} target="_blank" rel="noopener" className="btn small ghost-plain">
          View event page ↗
        </a>
      </div>
      {!event.published && !event.deleted_at && <p className="notice">This event is a draft. Only your team can see it. Tick Published under Details to share it.</p>}
      {children}
    </div>
  );
}
