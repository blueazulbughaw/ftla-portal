"use client";

import { useRef, useState } from "react";
import type { ParkingMap } from "@/lib/event-page";

/** Parking maps in tabs. Tapping a map opens it full size. */
export default function ParkingTabs({ maps }: { maps: ParkingMap[] }) {
  const [tab, setTab] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const m = maps[tab] ?? maps[0];
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // Arrow keys move between tabs, like a native tab bar.
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next = (tab + (e.key === "ArrowRight" ? 1 : maps.length - 1)) % maps.length;
    setTab(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className="ev-parking">
      {maps.length > 1 && (
        <div className="ev-tabs" role="tablist" aria-label="Parking" onKeyDown={onKey}>
          {maps.map((x, i) => (
            <button
              key={x.label}
              ref={(el) => { tabs.current[i] = el; }}
              type="button"
              role="tab"
              id={`park-tab-${i}`}
              aria-selected={i === tab}
              aria-controls="park-panel"
              tabIndex={i === tab ? 0 : -1}
              onClick={() => setTab(i)}
            >
              {x.label}
            </button>
          ))}
        </div>
      )}
      <div className="ev-park-panel" id="park-panel" role="tabpanel" aria-labelledby={`park-tab-${tab}`}>
        <button type="button" className="ev-park-map" onClick={() => dialog.current?.showModal()} aria-label={`View the ${m.label} map full size`}>
          <img src={m.image} alt={`Map: ${m.label}`} loading="lazy" />
          <span className="ev-zoom">View full size</span>
        </button>
        <div className="ev-park-list">
          <ol>
            {m.items.map((it) => (
              <li key={it.badge + it.name}>
                <span className="ev-badge" aria-hidden="true">{it.badge}</span>
                <div>
                  <b>{it.name}</b>
                  {it.body && <p className="soft">{it.body}</p>}
                </div>
                {it.walk && <span className="ev-walk">{it.walk}</span>}
              </li>
            ))}
          </ol>
          {m.note && <p className="soft small">{m.note}</p>}
        </div>
      </div>
      <dialog ref={dialog} className="ev-lightbox" onClick={(e) => e.target === e.currentTarget && dialog.current?.close()} aria-label={`${m.label} map`}>
        <img src={m.full || m.image} alt={`Map: ${m.label}`} />
        <form method="dialog"><button className="btn small" autoFocus>Close</button></form>
      </dialog>
    </div>
  );
}
