import { redirect } from "next/navigation";

// The old Site admins page. Leads and their titles now live on each organization's Leads page.
export default function SiteAdmins() {
  redirect("/manage");
}
