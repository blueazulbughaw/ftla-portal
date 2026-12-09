"use client";

import { useEffect, useState, type ReactNode } from "react";

type Tab = { id: string; label: string; content: ReactNode };

/**
 * Folder-style tabs. Every panel stays in the page (only hidden), so a form around them
 * saves all tabs at once. If a required field on a hidden tab is empty, that tab opens.
 * The open tab is remembered for this visit, so saving brings you back to it.
 */
export default function FolderTabs({ tabs, storageKey }: { tabs: Tab[]; storageKey: string }) {
  const [active, setActive] = useState(tabs[0]?.id);
  useEffect(() => {
    const saved = sessionStorage.getItem(storageKey);
    if (saved && tabs.some((t) => t.id === saved)) setActive(saved);
  }, [storageKey, tabs]);
  const open = (id: string) => {
    setActive(id);
    sessionStorage.setItem(storageKey, id);
  };
  return (
    <div
      className="folder"
      onInvalidCapture={(e) => {
        const panel = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]");
        if (panel?.dataset.tab && panel.dataset.tab !== active) {
          open(panel.dataset.tab);
          // Once the tab shows, point at the empty field.
          const field = e.target as HTMLInputElement;
          requestAnimationFrame(() => field.reportValidity?.());
        }
      }}
    >
      <div className="folder-tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={t.id === active}
            aria-controls={`panel-${t.id}`}
            className={t.id === active ? "on" : ""}
            onClick={() => open(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} id={`panel-${t.id}`} role="tabpanel" aria-labelledby={`tab-${t.id}`} data-tab={t.id} className="folder-panel" hidden={t.id !== active}>
          {t.content}
        </div>
      ))}
    </div>
  );
}
