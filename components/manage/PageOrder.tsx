"use client";

import { useEffect, useRef, useState } from "react";
import { EVENT_SECTIONS, sectionOrder } from "@/lib/event-sections";

const LABEL = Object.fromEntries(EVENT_SECTIONS.map((s) => [s.key, s.label]));

/**
 * The order of the public event page's sections, like the homepage sections: drag a section by its
 * handle, or move it with the arrows. The list folds away so it doesn't take up the tab.
 * Sections with nothing filled in are skipped on the page wherever they sit.
 * The order saves with the event form: each change tells autosave.
 */
export default function PageOrder({ initial }: { initial?: string[] }) {
  const [order, setOrder] = useState(() => sectionOrder(initial));
  const [dragging, setDragging] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const first = useRef(true);

  // A hidden field changing fires no event, so announce it for autosave (not on first load).
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    field.current?.dispatchEvent(new Event("change", { bubbles: true }));
  }, [order]);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length || from === to) return;
    setOrder((o) => {
      const next = [...o];
      const [k] = next.splice(from, 1);
      next.splice(to, 0, k);
      return next;
    });
  };

  // Drag by the handle with a mouse, finger or pen. The row takes the place of the row under the pointer.
  const startDrag = (e: React.PointerEvent, key: string) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDragging(key);
  };
  const onDrag = (e: React.PointerEvent) => {
    if (!dragging || !list.current) return;
    const rows = [...list.current.querySelectorAll<HTMLElement>(":scope > li")];
    const from = order.indexOf(dragging);
    const to = rows.findIndex((el) => {
      const b = el.getBoundingClientRect();
      return e.clientY >= b.top && e.clientY <= b.bottom;
    });
    if (to === -1 || to === from) return;
    const b = rows[to].getBoundingClientRect();
    const past = to > from ? e.clientY > b.top + b.height / 2 : e.clientY < b.top + b.height / 2;
    if (past) move(from, to);
  };
  const endDrag = () => setDragging(null);

  return (
    <details className="page-order">
      <summary>
        <span className="pp-sum">
          <b>Page order</b>
          <span className="soft small">Drag the {order.length} sections of the public event page into the order you want. Empty ones are skipped.</span>
        </span>
        <span className="pill soon po-toggle" aria-hidden="true" />
      </summary>
      <input ref={field} type="hidden" name="d_section_order" value={JSON.stringify(order)} />
      <ol ref={list} onPointerMove={onDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
        {order.map((k, i) => (
          <li key={k} className={`he-card ${dragging === k ? "is-dragging" : ""}`}>
            <button type="button" className="he-grip" aria-label={`Drag to move ${LABEL[k]}`} onPointerDown={(e) => startDrag(e, k)}>⠿</button>
            <span className="po-n">{i + 1}</span>
            <span className="po-label">{LABEL[k]}</span>
            <button type="button" className="icon-btn" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${LABEL[k]} up`}>↑</button>
            <button type="button" className="icon-btn" onClick={() => move(i, i + 1)} disabled={i === order.length - 1} aria-label={`Move ${LABEL[k]} down`}>↓</button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn small ghost-plain" onClick={() => setOrder(sectionOrder())}>Back to the usual order</button>
    </details>
  );
}
