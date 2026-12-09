import { redirect } from "next/navigation";
import { hubContext } from "@/lib/hub-server";

// Older link: the event's details now live on its page in My Events.
export default async function ExperienceIndex() {
  const { eventKey } = await hubContext("/hub/experience");
  redirect(`/hub/events/${eventKey}`);
}
