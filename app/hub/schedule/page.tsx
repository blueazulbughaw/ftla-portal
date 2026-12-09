import { redirect } from "next/navigation";
import { hubContext } from "@/lib/hub-server";
import { eventLink } from "@/lib/hub-tabs";

// Older link: the agenda now lives on the event's page in My Events.
export default async function OldSchedule() {
  const { eventKey } = await hubContext("/hub/schedule");
  redirect(eventLink(eventKey, "/hub/schedule"));
}
