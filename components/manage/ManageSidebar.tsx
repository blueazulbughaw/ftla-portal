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
 * The section for the page you're on starts open.
 */
export default function ManageSidebar({ orgs, events, home, siteAdmin = false }: { orgs: SideOrg[]; events: SideEvent[]; home: { slug: string; name: string }; siteAdmin?: boolean }) {
  const path = usePathname();
  const [hash, setHash] = useState("");
  const [open, setOpen] = useState(false);
  const inAdmin = /^\/[^/]+\/admin(\/|$)/.test(path) || path.startsWith("/manage");
  const [hubOpen, setHubOpen] = useState(!inAdmin);
  const [adminOpen, setAdminOpen] = useState(inAdmin);

  // The organization being managed: the one in the address, else the home one, else the first.
  const m = path.match(/^\/([^/]+)\/admin(?:\/events\/([^/]+))?/);
  const org = orgs.find((o) => o.slug === m?.[1]) ?? orgs.find((o) => o.slug === home.slug) ?? orgs[0] ?? null;
  const base = org ? `/${org.slug}/admin` : "";
  const mine = events.filter((e) => e.org === org?.slug);
  const current = mine.find((e) => e.id === m?.[2]) ?? null;

  const isOn = (href: string, exact = false) => (exact ? path === href : path === href || path.startsWith(href + "/"));
  const close = () => setOpen(false);

  const eventPages = (e: SideEvent): Sub[] => {
    const eb = `${base}/events/${e.id}`;
    return [
      {
        href: eb,
        label: "Event Settings",
        exact: true,
        deep: [
          { href: `${eb}#basics`, label: "Details" },
          { href: `${eb}#sections`, label: "Sections" },
          { href: `${eb}#agenda-block`, label: "Agenda" },
          { href: `${eb}#hosts`, label: "Hosts" },
          { href: `${eb}#links`, label: "Slides and links" },
          { href: `${eb}#page`, label: "Event page" },
          { href: `${eb}#survey`, label: "Survey" },
        ],
      },
      { href: `${eb}/plan`, label: "Planning" },
      { href: `${eb}/announcements`, label: "Announcements" },
      ...(org?.reporting ? [{ href: `${eb}/attendees`, label: "Attendees report" }] : []),
      { href: `/${e.org}/events/${e.slug}`, label: "View Event Page", external: true },
    ];
  };

  const hubItems: Item[] = [
    { href: "/hub/profile", label: "My Profile", icon: "user" },
    { href: "/hub/events", label: "My Events", icon: "calendar" },
    {
      href: "/hub/contacts",
      label: "Community",
      icon: "users",
      children: [
        { href: "/hub/contacts", label: "My contacts" },
        { href: "/hub/directory", label: "Member directory" },
      ],
    },
    { href: "/hub/settings", label: "My Settings", icon: "settings" },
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
          // No list of events here. Inside an event, its pages (Settings, Planning...) show underneath.
          children: current ? [{ href: `${base}/events/${current.id}`, label: current.title }] : undefined,
        },
        // Demographics is a tab on the Members page.
        { href: `${base}/community`, label: "Members", icon: "users", also: [`${base}/reports`] },
        // Everyone ticked as Lead, with their titles.
        { href: `${base}/leads`, label: "Leads", icon: "shield" },
      ]
    : [];

  const groupOn = (it: Item) =>
    isOn(it.href, it.exact) || (it.match ? path.startsWith(it.match) : false) || (it.also ?? []).some((h) => isOn(h)) || (it.children ?? []).some((c) => isOn(c.href, c.exact));

  const renderItems = (items: Item[], admin: boolean) =>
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
              {it.children.map((c) => {
                const ev = admin && it.label === "Events" ? mine.find((e) => c.href === `${base}/events/${e.id}`) : undefined;
                const here = current && ev?.id === current.id;
                return (
                  <div key={c.href}>
                    <Link href={c.href} className={path === c.href || here ? "on" : ""} aria-current={path === c.href ? "page" : undefined} onClick={close}>
                      {c.label}
                    </Link>
                    {here && ev && (
                      <div className="side-event">
                        {eventPages(ev).map((p) => (
                          <div key={p.href}>
                            {p.external ? (
                              <a href={p.href} target="_blank" rel="noopener">{p.label} ↗</a>
                            ) : (
                              <Link href={p.href} className={(p.exact ? path === p.href : isOn(p.href)) ? "on" : ""} onClick={close}>{p.label}</Link>
                            )}
                            {p.deep && path === p.href && (
                              <div className="side-deep">
                                {p.deep.map((d) => (
                                  <a key={d.href} href={d.href} className={hash === d.href ? "on" : ""} onClick={() => { setHash(d.href); close(); }}>{d.label}</a>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    });

  const showAdmin = orgs.length > 0 || siteAdmin;

  return (
    <aside className={`hub-side ${open ? "is-open" : ""}`} onKeyDown={(e) => e.key === "Escape" && close()}>
      {/* Phones only: the menu is a drawer from the left, like the glad.codes admin. */}
      <button className="hub-menu" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="side-menu">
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
          {hubOpen && <div className="side-group">{renderItems(hubItems, false)}</div>}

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
                  {org ? renderItems(adminItems, true) : null}
                  {orgs.length > 1 && (
                    <Link href="/manage" className={`hub-link ${path === "/manage" ? "on" : ""}`} onClick={close}><Icon name="arrow" /> <span>Switch organization</span></Link>
                  )}
                </div>
              )}
            </>
          )}

          <div className="side-foot">
            {!orgs.length && (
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
