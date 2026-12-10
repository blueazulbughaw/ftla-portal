"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** The tab row on an event's hub page. */
export default function EventTabsNav({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="folder-tabs community-tabs" aria-label="Event sections">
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
