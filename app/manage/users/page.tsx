import { redirect } from "next/navigation";

// All users moved into the Site admin, at /ch-admin/users.
export default function OldUsers() {
  redirect("/ch-admin/users");
}
