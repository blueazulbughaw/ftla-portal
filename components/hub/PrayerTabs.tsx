"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Prayer in the menu is one page with two tabs: the requests I shared, then everyone's requests. */
export default function PrayerTabs() {
  const path = usePathname();
  const tabs = [
    { href: "/hub/prayer", label: "My prayer requests" },
    { href: "/hub/prayer/bank", label: "Prayer bank" },
  ];
  return (
    <nav className="folder-tabs community-tabs" aria-label="Prayer">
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
