"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** The Site admin's tabs: every community, every user, and the platform account's own sign-in. */
export default function SiteAdminTabs() {
  const path = usePathname();
  const tabs = [
    { href: "/ch-admin", label: "Communities" },
    { href: "/ch-admin/users", label: "Users" },
    { href: "/ch-admin/account", label: "My sign-in" },
  ];
  return (
    <nav className="folder-tabs community-tabs" aria-label="Site admin">
      {tabs.map((t) => {
        const on = t.href === "/ch-admin" ? path === "/ch-admin" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
