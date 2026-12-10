"use client";

import { useState } from "react";
import { EVENT_SECTIONS, sectionOrder } from "@/lib/event-sections";

const LABEL = Object.fromEntries(EVENT_SECTIONS.map((s) => [s.key, s.label]));

/**
 * The order of the public event page's sections, like the homepage sections: move one up or down.
 * Only sections with something filled in show on the page; empty ones are skipped wherever they sit.
 * The order saves with the event form (autosave picks up the button clicks).
 */
export default function PageOrder({ initial }: { initial?: string[] }) {
  const [order, setOrder] = useState(() => sectionOrder(initial));
  const move = (i: number, to: number) => {
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    const [k] = next.splice(i, 1);
    next.splice(to, 0, k);
    setOrder(next);
  };
  return (
    <div className="page-order">
      <input type="hidden" name="d_section_order" value={JSON.stringify(order)} />
      <ol>
        {order.map((k, i) => (
          <li key={k} className="he-card">
            <span className="po-n">{i + 1}</span>
            <span className="po-label">{LABEL[k]}</span>
            <button type="button" className="icon-btn" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${LABEL[k]} up`}>↑</button>
            <button type="button" className="icon-btn" onClick={() => move(i, i + 1)} disabled={i === order.length - 1} aria-label={`Move ${LABEL[k]} down`}>↓</button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn small ghost-plain" onClick={() => setOrder(sectionOrder())}>Back to the usual order</button>
    </div>
  );
}
