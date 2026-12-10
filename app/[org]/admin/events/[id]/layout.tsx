import { notFound } from "next/navigation";
import EventTabs from "@/components/manage/EventTabs";
import EventTitleCard from "@/components/manage/EventTitleCard";
import { manageContext } from "@/lib/manage";
import { restoreEvent } from "@/app/manage/actions";

// Every event's admin pages share its tabs, a link to its public page, and a note while it is a draft or deleted.
export default async function EventAdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const { supabase, org } = await manageContext(slug);
  const { data: event } = await supabase.from("events").select("id,slug,title,published,deleted_at").eq("id", id).eq("org_id", org.id).maybeSingle();
  if (!event) notFound();
  return (
    <div className="event-admin">
      {/* Which event this is, on every tab. The name is editable on the Settings tab. */}
      <EventTitleCard title={event.title} base={`/${org.slug}/admin/events/${id}`} orgSlug={org.slug} eventId={event.id} publicHref={`/${org.slug}/events/${event.slug}`} />
      {event.deleted_at && (
        <form action={restoreEvent} className="notice row">
          <input type="hidden" name="org_slug" value={org.slug} />
          <input type="hidden" name="event_id" value={event.id} />
          <span>This event is in Recently deleted, so nobody outside your team can see it.</span>
          <button className="btn small">Restore it</button>
        </form>
      )}
      {/* The event's tabs. The link to its public page is in the name card above. */}
      <div className="event-tabs-row">
        <EventTabs base={`/${org.slug}/admin/events/${id}`} reporting={org.addons.includes("reporting")} />
      </div>
      {!event.published && !event.deleted_at && <p className="notice">This event is a draft. Only your team can see it. Tick Published in the Basics tab to share it.</p>}
      {children}
    </div>
  );
}
