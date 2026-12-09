"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { orgFromPath } from "@/lib/slugs";

/** "Log in" in the top bar. On an organization's pages, signing up makes you one of its members. */
export default function LoginLink() {
  const path = usePathname() ?? "/";
  const org = orgFromPath(path);
  const href = org ? `/login?org=${org}&next=${encodeURIComponent(path)}` : "/login";
  return <Link href={href} className="btn small">{org ? "Log in or sign up" : "Log in"}</Link>;
}
