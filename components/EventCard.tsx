import Link from "next/link";
import { type PortalEvent, STATUS_LABEL, isPast, monthDay } from "@/lib/events";

export default function EventCard({ event, next, href }: { event: PortalEvent; next?: boolean; href?: string }) {
  const { mo, dd } = monthDay(event.date);
  const past = isPast(event);
  // Cancelled: just the date, the name and why. Not a link, since there's nothing to go and see.
  if (event.status === "cancelled") {
    return (
      <div className="event is-cancelled">
        <div className="date-tile">
          <span className="mo">{mo}</span>
          <span className="dd">{dd}</span>
        </div>
        <div className="body">
          <h3>
            <span className="status-flag cancelled">{STATUS_LABEL.cancelled}</span>
            {event.title}
          </h3>
          {event.statusNote && <p className="status-note">{event.statusNote}</p>}
        </div>
      </div>
    );
  }
  return (
    <Link href={href ?? `/events/${event.slug}`} className={`event${next ? " is-next" : ""}${event.status ? ` is-${event.status}` : ""}`}>
      <div className="date-tile">
        <span className="mo">{mo}</span>
        <span className="dd">{dd}</span>
      </div>
      <div className="body">
        <h3>
          {next && !event.status && <span className="next-flag">Next up</span>}
          {event.status && <span className={`status-flag ${event.status}`}>{STATUS_LABEL[event.status]}</span>}
          {event.title}
        </h3>
        {event.statusNote && <p className="status-note">{event.statusNote}</p>}
        <p className="desc">{event.summary}</p>
        <p className="meta">
          {event.tentative && <span className="tbc">Date to be confirmed</span>}
          <span>{event.time}</span>
          <span>{event.place}</span>
        </p>
      </div>
      <div className="side">
        <span className={`cat ${event.category}`}>{event.label}</span>
        {event.price && <span className="price">{event.price}</span>}
        {past && !event.status && <span className="pill soon">Past</span>}
      </div>
    </Link>
  );
}
