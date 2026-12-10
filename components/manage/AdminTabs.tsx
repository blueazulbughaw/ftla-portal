"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Tabs across the top of an admin area, so related pages sit together instead of in the menu:
 * Homepage Settings (sections, look and feel), Community Settings (details, sign-up questions,
 * add-ons, Luma and webhooks), Events (events, event types) and Members (members & roles, leads, demographics, invite).
 */
export default function AdminTabs({ org, home, owner = false }: { org: string; home: boolean; owner?: boolean }) {
  const path = usePathname();
  const b = `/${org}/admin`;
  const groups: { label: string; href: string }[][] = [
    [
      { label: "Homepage sections", href: `${b}/home` },
      { label: "Look and feel", href: `${b}/theme` },
    ],
    [
      { label: "Community details", href: `${b}/settings` },
      ...(home ? [{ label: "Sign-up questions", href: `${b}/signup` }] : []),
      // Only the Community Hub owner sets up add-ons and integrations.
      ...(owner
        ? [
            { label: "Add-ons", href: `${b}/addons` },
            { label: "Luma and webhooks", href: `${b}/integrations` },
          ]
        : []),
    ],
    [
      { label: "Events", href: b },
      { label: "Event types", href: `${b}/types` },
    ],
    [
      { label: "Members & Roles", href: `${b}/community` },
      { label: "Leads", href: `${b}/leads` },
      { label: "Demographics", href: `${b}/reports` },
      { label: "Invite to Community", href: `${b}/invite` },
    ],
  ];
  const tabs = groups.find((g) => g.some((t) => path === t.href || path.startsWith(`${t.href}/`) && t.href !== b));
  if (!tabs) return null;
  return (
    <nav className="folder-tabs community-tabs" aria-label="This section">
      {tabs.map((t) => {
        const on = path === t.href || (t.href !== b && path.startsWith(`${t.href}/`));
        return (
          <Link key={t.href} href={t.href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
