"use client";

import { useEffect, useState } from "react";

export type EditorTab = { key: string; label: string; hint: string; onlyWith?: string };

/**
 * Tabs for the event editor. Every field stays in the form (so it all saves); the tabs only
 * show one group at a time. The chosen tab is kept in the address (#tab-day) for reloads.
 * A tab with onlyWith shows while that section switch is on (like Hackathon).
 */
export default function EditorTabs({ formId, tabs }: { formId: string; tabs: EditorTab[] }) {
  const [active, setActive] = useState(tabs[0].key);

  useEffect(() => {
    const fromHash = window.location.hash.replace("#tab-", "");
    if (tabs.some((t) => t.key === fromHash)) setActive(fromHash);
  }, [tabs]);

  useEffect(() => {
    document.getElementById(formId)?.setAttribute("data-active", active);
  }, [active, formId]);

  const pick = (key: string) => {
    setActive(key);
    history.replaceState(null, "", `#tab-${key}`);
    document.getElementById(formId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const current = tabs.find((t) => t.key === active) ?? tabs[0];

  return (
    <div className="ed-tabs-wrap">
      <nav className="ed-tabs" aria-label="Event editor sections">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`ed-tab ${t.key === active ? "on" : ""}`}
            data-only-with={t.onlyWith}
            aria-current={t.key === active ? "true" : undefined}
            onClick={() => pick(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <p className="soft small ed-hint">{current.hint}</p>
    </div>
  );
}
