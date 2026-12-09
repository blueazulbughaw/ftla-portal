import Hero from "@/components/hub/Hero";
import EventTabsNav from "@/components/hub/EventTabsNav";
import { hubContext } from "@/lib/hub-server";
import { eventTabsFor } from "@/lib/hub-tabs";
import { formatLong } from "@/lib/events";

// One event in the hub: its name on top, then its tabs (Overview, Agenda, Getting Here...).
export default async function HubEventLayout({ children, params }: { children: React.ReactNode; params: Promise<{ key: string }> }) {
  const { key } = await params;
  const { event, features, eventKey } = await hubContext(`/hub/events/${key}`, key);
  // Cancelled: say so and why, without the tabs and details of an event that isn't happening.
  if (event.status === "cancelled") {
    return (
      <div className="hub-body">
        <div className="block cancelled-page">
          <span className="status-flag cancelled">Cancelled</span>
          <h1 className="h2">{event.title}</h1>
          <p className="soft">{formatLong(event.date)}</p>
          <p className="status-banner cancelled" role="status">
            <b>This event has been cancelled.</b>
            {event.statusNote && <span> {event.statusNote}</span>}
          </p>
        </div>
      </div>
    );
  }
  const tabs = eventTabsFor(features).map((t) => ({ href: t.slug ? `/hub/events/${eventKey}/${t.slug}` : `/hub/events/${eventKey}`, label: t.label }));
  return (
    <>
      <Hero kicker={`${event.label} · ${formatLong(event.date)}`} title={event.title} intro={event.summary} />
      <div className="hub-body hub-tabs-wrap">
        <EventTabsNav tabs={tabs} />
      </div>
      {children}
    </>
  );
}
