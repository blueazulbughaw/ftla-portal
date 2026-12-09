"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import Icon, { type AnyIcon } from "@/components/Icon";
import { signOut } from "@/app/login/actions";

export type SideOrg = { slug: string; name: string; role: string; reporting: boolean };
export type SideEvent = { id: string; org: string; slug: string; title: string; starts_on: string };

type Sub = { href: string; label: string; exact?: boolean; external?: boolean; deep?: Sub[] };
/** `also`: other pages (tabs inside this page) that keep this item highlighted. */
type Item = { href: string; label: string; icon: AnyIcon; children?: Sub[]; exact?: boolean; match?: string; also?: string[] };

/**
 * The left menu, the same in the attendee hub and the admin. Two sections, each opened and
 * closed from its heading: My Community Hub (everyone) and Admin hub (the organization's team).
 * Both sections start open on every page.
 */
export default function ManageSidebar({ orgs, home, siteAdmin = false }: { orgs: SideOrg[]; events: SideEvent[]; home: { slug: string; name: string }; siteAdmin?: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  // Both sections start open on every page; each can still be closed from its heading.
  const [hubOpen, setHubOpen] = useState(true);
  const [adminOpen, setAdminOpen] = useState(true);

  // The organization being managed: the one in the address, else the home one, else the first.
  const m = path.match(/^\/([^/]+)\/admin(?:\/events\/([^/]+))?/);
  const org = orgs.find((o) => o.slug === m?.[1]) ?? orgs.find((o) => o.slug === home.slug) ?? orgs[0] ?? null;
  const base = org ? `/${org.slug}/admin` : "";

  const isOn = (href: string, exact = false) => (exact ? path === href : path === href || path.startsWith(href + "/"));
  const close = () => setOpen(false);

  const hubItems: Item[] = [
    { href: "/hub/profile", label: "My Profile", icon: "user" },
    { href: "/hub/events", label: "My Events", icon: "calendar" },
    // My contacts and Member directory are tabs on the Community page, not a sub-menu.
    { href: "/hub/contacts", label: "Community", icon: "users", also: ["/hub/directory"] },
    // Prayer bank and My prayer requests are tabs on one page.
    { href: "/hub/prayer", label: "Prayer", icon: "heart" },
    // Notifications is a card on the My Settings page, not a menu item. "also" keeps My Settings highlighted there.
    { href: "/hub/settings", label: "My Settings", icon: "settings", also: ["/hub/settings/notifications"] },
    { href: "/hub/guide", label: "Hub Guide", icon: "book" },
  ];

  const adminItems: Item[] = org
    ? [
        // Look and feel is a tab inside Homepage Settings.
        { href: `${base}/home`, label: "Homepage Settings", icon: "grid", also: [`${base}/theme`] },
        // Sign-up questions, add-ons, and Luma and webhooks are tabs inside Community Settings.
        { href: `${base}/settings`, label: "Community Settings", icon: "shield", also: [`${base}/signup`, `${base}/addons`, `${base}/integrations`] },
        {
          href: base,
          label: "Events",
          icon: "calendar",
          match: `${base}/events`,
          exact: true,
          // Event types is a tab on the Events page.
          also: [`${base}/types`],
          // No list of events here: each event's pages are tabs on the event itself.
        },
        // Demographics is a tab on the Members page.
        { href: `${base}/community`, label: "Members", icon: "users", also: [`${base}/reports`] },
        // Everyone ticked as Lead, with their titles.
        { href: `${base}/leads`, label: "Leads", icon: "shield" },
      ]
    : [];

  const groupOn = (it: Item) =>
    isOn(it.href, it.exact) || (it.match ? path.startsWith(it.match) : false) || (it.also ?? []).some((h) => isOn(h)) || (it.children ?? []).some((c) => isOn(c.href, c.exact));

  const renderItems = (items: Item[]) =>
    items.map((it) => {
      const on = groupOn(it);
      return (
        <div key={it.label}>
          <Link href={it.href} className={`hub-link ${on ? "on" : ""}`} aria-current={on && !it.children ? "page" : undefined} onClick={close}>
            <Icon name={it.icon} /> <span>{it.label}</span>
            {it.children && <Icon name="chevron" size={16} className="chev" />}
          </Link>
          {it.children && on && (
            <div className="hub-sub">
              {it.children.map((c) => (
                <div key={c.href}>
                  <Link href={c.href} className={isOn(c.href, c.exact) ? "on" : ""} aria-current={path === c.href ? "page" : undefined} onClick={close}>
                    {c.label}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    });

  const showAdmin = orgs.length > 0 || siteAdmin;

  return (
    <aside className={`hub-side ${open ? "is-open" : ""}`} onKeyDown={(e) => e.key === "Escape" && close()}>
      {/* Phones only: the menu is a drawer from the left, like the glad.codes admin. */}
      <button className="hub-menu" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="side-menu" aria-label="Menu">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
        Menu
      </button>
      <div className="hub-overlay" onClick={close} aria-hidden="true" />
      <div className="hub-side-in" id="side-menu">
        <button type="button" className="hub-close" onClick={close} aria-label="Close menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></svg>
        </button>
        <nav className="hub-nav">
          <button type="button" className={`side-section ${hubOpen ? "is-open" : ""}`} onClick={() => setHubOpen(!hubOpen)} aria-expanded={hubOpen}>
            <span>My Community Hub</span>
            <Icon name="chevron" size={16} className="chev" />
          </button>
          {hubOpen && <div className="side-group">{renderItems(hubItems)}</div>}

          {showAdmin && (
            <>
              <button type="button" className={`side-section admin ${adminOpen ? "is-open" : ""}`} onClick={() => setAdminOpen(!adminOpen)} aria-expanded={adminOpen}>
                <span>
                  Admin hub
                  {org && <small>{org.name}</small>}
                </span>
                <Icon name="chevron" size={16} className="chev" />
              </button>
              {adminOpen && (
                <div className="side-group">
                  {org ? renderItems(adminItems) : null}
                  {orgs.length > 1 && (
                    <Link href="/manage" className={`hub-link ${path === "/manage" ? "on" : ""}`} onClick={close}><Icon name="arrow" /> <span>Switch organization</span></Link>
                  )}
                </div>
              )}
            </>
          )}

          <div className="side-foot">
            {/* Starting an organization is for community leaders: site admins only. */}
            {/* Site admins: every account across all communities. */}
            {siteAdmin && (
              <Link href="/manage/users" className={`hub-link ${path === "/manage/users" ? "on" : ""}`} onClick={close}><Icon name="users" /> <span>All users</span></Link>
            )}
            {siteAdmin && !orgs.length && (
              <Link href="/manage/new" className={`hub-link ${path === "/manage/new" ? "on" : ""}`} onClick={close}><Icon name="plus" /> <span>Create an organization</span></Link>
            )}
            <SignOut />
          </div>
        </nav>
      </div>
    </aside>
  );
}

export function SignOut() {
  return (
    <form action={signOut}>
      <button className="hub-link linkish"><Icon name="arrow" /> <span>Sign out</span></button>
    </form>
  );
}
