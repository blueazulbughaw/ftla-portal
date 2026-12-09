import Link from "next/link";
import Icon from "@/components/Icon";
import Hero from "@/components/hub/Hero";
import { hubBasics } from "@/lib/hub-server";
import { isPastEvent } from "@/lib/data";
import { formatLong } from "@/lib/events";
import type { FullEvent } from "@/lib/data";

export const metadata = { title: "My Events" };

// Every event with a participant hub, as cards. Opening one shows its tabs.
export default async function MyEvents() {
  const { hubEvents } = await hubBasics("/hub/events");
  const upcomingList = hubEvents.filter((e) => !isPastEvent(e));
  const pastList = hubEvents.filter(isPastEvent);
  return (
    <>
      <Hero kicker="My Events" title="Your events." intro="Open an event for its agenda, directions, food and day-of details." />
      <div className="hub-body">
        {hubEvents.length === 0 && (
          <div className="card">
            <p className="soft">No events have a participant hub yet. When an organizer turns it on for an event, it shows up here.</p>
          </div>
        )}
        {upcomingList.length > 0 && <EventGrid title="Upcoming" list={upcomingList} />}
        {pastList.length > 0 && <EventGrid title="Past" list={pastList} />}
      </div>
    </>
  );
}

function EventGrid({ title, list }: { title: string; list: FullEvent[] }) {
  return (
    <section>
      <h2 className="h3">{title}</h2>
      <div className="event-list">
        {list.map((e) =>
          // Cancelled: the name, date and why, with no link into an event that isn't happening.
          e.event.status === "cancelled" ? (
            <div key={e.key} className="tile is-cancelled">
              <span className="card-ico"><Icon name="calendar" /></span>
              <div>
                <b><span className="status-flag cancelled">Cancelled</span> {e.event.title}</b>
                <p className="soft small">{formatLong(e.event.date)}</p>
                {e.event.statusNote && <p className="status-note small">{e.event.statusNote}</p>}
              </div>
            </div>
          ) : (
          <Link key={e.key} href={`/hub/events/${e.key}`} className="tile">
            <span className="card-ico"><Icon name="calendar" /></span>
            <div>
              <b>{e.event.status === "postponed" && <span className="status-flag postponed">Postponed</span>} {e.event.title}</b>
              <p className="soft small">{formatLong(e.event.date)}{e.event.place ? ` · ${e.event.place}` : ""}</p>
            </div>
            <Icon name="arrow" size={16} />
          </Link>
          ),
        )}
      </div>
    </section>
  );
}
