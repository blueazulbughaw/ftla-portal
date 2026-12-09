import { redirect } from "next/navigation";

// Organization admin lives at /<org>/admin. /manage picks the organization.
export default function AdminRedirect() {
  redirect("/manage");
}
