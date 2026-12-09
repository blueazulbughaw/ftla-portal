import { redirect } from "next/navigation";

// Older link (and older notifications): My prayer requests is now the first tab, at /hub/prayer.
export default function OldMine() {
  redirect("/hub/prayer");
}
