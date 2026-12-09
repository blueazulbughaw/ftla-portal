"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import Icon, { type AnyIcon } from "@/components/Icon";
import { SignOut } from "./ManageSidebar";

const ITEMS: { href: string; label: string; icon: AnyIcon }[] = [
  { href: "/ch-admin", label: "Communities", icon: "grid" },
  { href: "/ch-admin/users", label: "Users", icon: "users" },
  { href: "/ch-admin/account", label: "My sign-in", icon: "shield" },
];

/**
 * The Site admin's left menu, built like the member portal's: a drawer from the left on phones
 * (Menu button far top-left), always open on wide screens.
 */
export default function SiteAdminSidebar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const isOn = (href: string) => (href === "/ch-admin" ? path === href : path === href || path.startsWith(`${href}/`));

  return (
    <aside className={`hub-side ${open ? "is-open" : ""}`} onKeyDown={(e) => e.key === "Escape" && close()}>
      <button className="hub-menu" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="site-admin-menu" aria-label="Menu">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
        Menu
      </button>
      <div className="hub-overlay" onClick={close} aria-hidden="true" />
      <div className="hub-side-in" id="site-admin-menu">
        <button type="button" className="hub-close" onClick={close} aria-label="Close menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></svg>
        </button>
        <nav className="hub-nav" aria-label="Site admin">
          <p className="side-section admin is-open" aria-hidden="true"><span>Site admin</span></p>
          <div className="side-group">
            {ITEMS.map((it) => {
              const on = isOn(it.href);
              return (
                <Link key={it.href} href={it.href} className={`hub-link ${on ? "on" : ""}`} aria-current={on ? "page" : undefined} onClick={close}>
                  <Icon name={it.icon} /> <span>{it.label}</span>
                </Link>
              );
            })}
          </div>
          <div className="side-foot">
            <SignOut />
          </div>
        </nav>
      </div>
    </aside>
  );
}
