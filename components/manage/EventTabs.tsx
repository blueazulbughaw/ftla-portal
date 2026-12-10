"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { EDITOR_TABS } from "@/lib/editor-tabs";

const FORM_ID = "event-form";

/**
 * One row of folder tabs for an event's admin pages: the editor's parts (Basics ... Hub only),
 * then Planning, Announcements and the Attendees report. On the editor page the editor tabs
 * switch in place (every field stays in the form, so it all saves); elsewhere they link back.
 * The chosen editor tab is kept in the address (#tab-day) for reloads.
 */
export default function EventTabs({ base, reporting }: { base: string; reporting: boolean }) {
  const path = usePathname();
  const onEditor = path === base;
  const [active, setActive] = useState(EDITOR_TABS[0].key);

  // Arriving on the editor (also from another tab with #tab-day): open the tab in the address.
  useEffect(() => {
    if (!onEditor) return;
    const fromHash = window.location.hash.replace("#tab-", "");
    setActive(EDITOR_TABS.some((t) => t.key === fromHash) ? fromHash : EDITOR_TABS[0].key);
  }, [onEditor, path]);

  useEffect(() => {
    if (onEditor) document.getElementById(FORM_ID)?.setAttribute("data-active", active);
  }, [active, onEditor]);

  const pick = (key: string) => {
    setActive(key);
    history.replaceState(null, "", `#tab-${key}`);
    document.getElementById(FORM_ID)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const pages = [
    { href: `${base}/plan`, label: "Planning" },
    { href: `${base}/announcements`, label: "Announcements" },
    ...(reporting ? [{ href: `${base}/attendees`, label: "Attendees report" }] : []),
  ];

  return (
    <nav className="folder-tabs" aria-label="This event">
      {EDITOR_TABS.map((t) =>
        onEditor ? (
          <button key={t.key} type="button" className={t.key === active ? "on" : ""} aria-current={t.key === active ? "true" : undefined} onClick={() => pick(t.key)}>
            {t.label}
          </button>
        ) : (
          <Link key={t.key} href={`${base}#tab-${t.key}`}>{t.label}</Link>
        ),
      )}
      {pages.map((p) => {
        const on = path.startsWith(p.href);
        return (
          <Link key={p.href} href={p.href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>
            {p.label}
          </Link>
        );
      })}
    </nav>
  );
}
