import EventOverview from "@/components/hub/EventOverview";
import EventSections from "@/components/hub/EventSections";

export const metadata = { title: "Event overview" };

export default async function EventOverviewPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ key }, { ok, error }] = await Promise.all([params, searchParams]);
  return (
    <>
      <EventOverview eventKey={key} />
      <EventSections eventKey={key} sections={["registration", "activities"]} ok={ok} error={error} />
    </>
  );
}
