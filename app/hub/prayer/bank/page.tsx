import { redirect } from "next/navigation";

// Older link: the other members' requests are now the Prayer Requests tab.
export default function OldBank() {
  redirect("/hub/prayer/requests");
}
