import { notFound, redirect } from "next/navigation";
import EventSections from "@/components/hub/EventSections";
import Participants from "@/components/hub/Participants";
import Sessions from "@/components/hub/Sessions";
import { hubContext } from "@/lib/hub-server";
import { EVENT_TABS, eventTabsFor } from "@/lib/hub-tabs";

export const metadata = { title: "Event" };

// Agenda, Getting Here, Food & Drinks, On the Day and Participants for one event.
export default async function EventTabPage({
  params,
  searchParams,
}: {
  params: Promise<{ key: string; tab: string }>;
  searchParams: Promise<{ ok?: string; error?: string; mine?: string; kind?: string }>;
}) {
  const [{ key, tab }, { ok, error, mine, kind }] = await Promise.all([params, searchParams]);
  const { features, eventKey } = await hubContext(`/hub/events/${key}/${tab}`, key);
  const def = EVENT_TABS.find((t) => t.slug === tab && t.slug);
  if (!def) notFound();
  // A tab the event has switched off goes back to the Overview.
  if (!eventTabsFor(features).includes(def)) redirect(`/hub/events/${eventKey}`);

  if (tab === "agenda") {
    return (
      <>
        {features.includes("agenda") && <Sessions mine={mine === "1"} kind={kind} eventKey={eventKey} />}
        <EventSections eventKey={eventKey} sections={def.sections} ok={ok} error={error} />
      </>
    );
  }
  if (tab === "participants") return <Participants eventKey={eventKey} ok={ok} error={error} />;
  return <EventSections eventKey={eventKey} sections={def.sections} ok={ok} error={error} />;
}
