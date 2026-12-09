"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Community Prayers is one page with two tabs: My Requests, then everyone else's Prayer Requests. */
export default function PrayerTabs() {
  const path = usePathname();
  const tabs = [
    { href: "/hub/prayer", label: "My Requests" },
    { href: "/hub/prayer/requests", label: "Prayer Requests" },
  ];
  return (
    <nav className="folder-tabs community-tabs" aria-label="Community Prayers">
      {tabs.map((t) => {
        const on = path === t.href;
        return (
          <Link key={t.href} href={t.href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
