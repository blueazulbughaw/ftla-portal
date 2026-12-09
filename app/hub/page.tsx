import { redirect } from "next/navigation";

// The hub opens on My Events.
export default function HubHome() {
  redirect("/hub/events");
}
