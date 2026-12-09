import { redirect } from "next/navigation";

// Starting a community moved into the Site admin.
export default function OldNew() {
  redirect("/ch-admin/new");
}
