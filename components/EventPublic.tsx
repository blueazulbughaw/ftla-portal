import Link from "next/link";
import { formatLong } from "@/lib/events";
import type { FullEvent } from "@/lib/data";
import { getUser, isAdminEmail } from "@/lib/supabase/server";
import EventRich from "@/components/event/EventRich";

// The public page for one event, in the full event page layout. Each part only shows when it has content.
export default async function EventPublic({ full }: { full: FullEvent }) {
  const { event } = full;
  const user = await getUser();
  const admin = isAdminEmail(user?.email);
  // A cancelled event: only that it was cancelled, and why. Nothing else to read or click.
  if (event.status === "cancelled") {
    return (
      <main className="wrap narrow section stack">
        <div className="block cancelled-page">
          <span className="status-flag cancelled">Cancelled</span>
          <h1 className="h2">{event.title}</h1>
          <p className="soft">{formatLong(event.date)}</p>
          <p className="status-banner cancelled" role="status">
            <b>This event has been cancelled.</b>
            {event.statusNote && <span> {event.statusNote}</span>}
          </p>
          <p><Link href={`/${full.org.slug}`} className="btn">See other {full.org.name} events</Link></p>
        </div>
      </main>
    );
  }
  // Every event uses the full event page layout; each part only shows when it has content.
  return <EventRich full={full} page={full.page ?? {}} admin={admin} />;
}
