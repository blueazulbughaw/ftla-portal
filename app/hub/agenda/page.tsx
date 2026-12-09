import { redirect } from "next/navigation";
import { hubContext } from "@/lib/hub-server";
import { eventLink } from "@/lib/hub-tabs";

// Older link: the agenda now lives on the event's page in My Events.
export default async function OldAgenda() {
  const { eventKey } = await hubContext("/hub/agenda");
  redirect(eventLink(eventKey, "/hub/agenda"));
}
