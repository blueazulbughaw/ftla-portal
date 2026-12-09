"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Community in the menu is one page with two tabs: the people you saved, and everyone who is listed. */
export default function CommunityTabs() {
  const path = usePathname();
  const tabs = [
    { href: "/hub/contacts", label: "My contacts" },
    { href: "/hub/directory", label: "Member directory" },
  ];
  return (
    <nav className="folder-tabs community-tabs" aria-label="Community">
      {tabs.map((t) => {
        const on = path === t.href || path.startsWith(`${t.href}/`);
        return (
          <Link key={t.href} href={t.href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
