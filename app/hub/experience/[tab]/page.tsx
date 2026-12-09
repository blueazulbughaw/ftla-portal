import { redirect } from "next/navigation";
import { hubContext } from "@/lib/hub-server";
import { eventLink } from "@/lib/hub-tabs";

// Older links (/hub/experience/food...) go to the same tab on the event's page.
export default async function ExperienceTab({ params }: { params: Promise<{ tab: string }> }) {
  const { tab } = await params;
  const { eventKey } = await hubContext(`/hub/experience/${tab}`);
  redirect(eventLink(eventKey, `/hub/experience/${tab}`));
}
