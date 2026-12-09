"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import Icon, { type AnyIcon } from "@/components/Icon";
import { SignOut } from "@/components/manage/ManageSidebar";

type Item = { href: string; label: string; icon: AnyIcon; children?: { href: string; label: string }[] };

// The member hub menu. Event pages (agenda, getting here, food...) live inside My Events.
export default function Sidebar({ home, adminHref }: { home: { slug: string; name: string }; adminHref: string | null }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  const items: Item[] = [
    { href: `/${home.slug}`, label: `${home.name} Homepage`, icon: "external" },
    { href: "/hub/profile", label: "My Profile", icon: "user" },
    { href: "/hub/events", label: "My Events", icon: "calendar" },
    {
      href: "/hub/community",
      label: "Community",
      icon: "users",
      children: [
        { href: "/hub/contacts", label: "My contacts" },
        { href: "/hub/directory", label: "Member directory" },
        { href: "/hub/community", label: "Community groups" },
      ],
    },
    { href: "/hub/guide", label: "Hub Guide", icon: "book" },
  ];

  const isOn = (href: string) => path === href || path.startsWith(href + "/");
  const groupOn = (it: Item) => isOn(it.href) || (it.children ?? []).some((c) => isOn(c.href));

  return (
    <aside className={`hub-side ${open ? "is-open" : ""}`}>
      <button className="hub-menu btn ghost small" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon name="grid" size={16} /> Menu
      </button>
      <div className="hub-side-in">
        <nav className="hub-nav" onClick={() => setOpen(false)}>
          {items.map((it) => {
            const on = groupOn(it);
            return (
              <div key={it.label}>
                <Link href={it.href} className={`hub-link ${on ? "on" : ""}`} aria-current={on && !it.children ? "page" : undefined}>
                  <Icon name={it.icon} /> <span>{it.label}</span>
                  {it.children && <Icon name="chevron" size={16} className="chev" />}
                </Link>
                {it.children && on && (
                  <div className="hub-sub">
                    {it.children.map((c) => (
                      <Link key={c.href} href={c.href} className={path === c.href ? "on" : ""} aria-current={path === c.href ? "page" : undefined}>
                        {c.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {adminHref && (
            <>
              <hr className="hub-line" />
              <Link href={adminHref} className="hub-link"><Icon name="shield" /> <span>Admin Panel</span></Link>
            </>
          )}
          <div className="side-foot"><SignOut /></div>
        </nav>
      </div>
    </aside>
  );
}
