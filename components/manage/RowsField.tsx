"use client";

import { useMemo, useState } from "react";

/**
 * A visual editor for a list the server reads as text: one item per line, parts separated by " | ".
 * Each item is a row of labeled boxes, dropdowns and ticks, with buttons to add, move and remove.
 * It writes the same text into a hidden field with `name`, so saving works exactly as before.
 */
export type Col = {
  label: string;
  placeholder?: string;
  /** text (default), long (a bigger box), url, select (pick one) or check (a tick). */
  type?: "text" | "long" | "url" | "select" | "check";
  options?: { value: string; label: string }[];
  /** For a tick: the word written when it's ticked, like "key" or "team". */
  checkValue?: string;
  /** How wide the box is in a row: 1 (narrow) to 3 (wide). */
  span?: 1 | 2 | 3;
};

type Row = { key: string; v: string[] };

let n = 0;
const newKey = () => `r${Date.now().toString(36)}${(n++).toString(36)}`;
// A "|" inside a value would split it in two, so it's swapped for a slash.
const clean = (s: string) => s.replace(/\|/g, "/").replace(/\r?\n/g, " ");

function parse(text: string, cols: Col[]): Row[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const parts = l.split("|").map((p) => p.trim());
      // Extra parts beyond the columns belong to the last one (like a description with a "|").
      if (parts.length > cols.length) parts.splice(cols.length - 1, parts.length, parts.slice(cols.length - 1).join(" / "));
      return { key: newKey(), v: cols.map((c, i) => (c.type === "check" ? (parts[i] && parts[i].toLowerCase() === (c.checkValue ?? "yes").toLowerCase() ? c.checkValue ?? "yes" : "") : parts[i] ?? "")) };
    });
}

function serialize(rows: Row[]): string {
  return rows
    .filter((r) => r.v.some((x) => x.trim()))
    .map((r) => r.v.map((x) => clean(x.trim())).join(" | ").replace(/( \| )+$/, ""))
    .join("\n");
}

export default function RowsField({
  name,
  label,
  initial = "",
  cols,
  addLabel = "Add",
  hint,
  emptyNote,
}: {
  name: string;
  label: string;
  initial?: string;
  cols: Col[];
  addLabel?: string;
  hint?: string;
  emptyNote?: string;
}) {
  const [rows, setRows] = useState<Row[]>(() => parse(initial, cols));
  const text = useMemo(() => serialize(rows), [rows]);
  const set = (i: number, c: number, value: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, v: r.v.map((x, k) => (k === c ? value : x)) } : r)));
  const move = (i: number, d: number) =>
    setRows((rs) => {
      const j = i + d;
      if (j < 0 || j >= rs.length) return rs;
      const out = [...rs];
      [out[i], out[j]] = [out[j], out[i]];
      return out;
    });
  const single = cols.length === 1;

  return (
    <div className="rows-field" role="group" aria-label={label}>
      <div className="rows-head">
        <b>{label}</b>
        {hint && <span className="soft small">{hint}</span>}
      </div>
      <textarea name={name} value={text} readOnly hidden />
      {rows.length === 0 && <p className="soft small rows-empty">{emptyNote ?? "Nothing added yet."}</p>}
      <ol className={`rows-list ${single ? "single" : ""}`}>
        {rows.map((r, i) => (
          <li key={r.key} className="rows-item">
            <div className="rows-cells">
              {cols.map((c, ci) => {
                const id = `${name}-${r.key}-${ci}`;
                const v = r.v[ci];
                const span = c.span ?? (c.type === "long" ? 3 : c.type === "check" ? 1 : 2);
                if (c.type === "check")
                  return (
                    <label key={ci} className="rows-check" data-span={span}>
                      <input type="checkbox" checked={Boolean(v)} onChange={(e) => set(i, ci, e.target.checked ? c.checkValue ?? "yes" : "")} /> {c.label}
                    </label>
                  );
                return (
                  <label key={ci} htmlFor={id} data-span={span} className={single ? "rows-solo" : ""}>
                    {!single && <span className="rows-label">{c.label}</span>}
                    {c.type === "select" ? (
                      <select id={id} value={v} onChange={(e) => set(i, ci, e.target.value)}>
                        {(c.options ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    ) : c.type === "long" ? (
                      <textarea id={id} rows={2} value={v} placeholder={c.placeholder} onChange={(e) => set(i, ci, e.target.value)} aria-label={single ? label : undefined} />
                    ) : (
                      <input id={id} type="text" inputMode={c.type === "url" ? "url" : undefined} value={v} placeholder={c.placeholder} onChange={(e) => set(i, ci, e.target.value)} aria-label={single ? `${label} ${i + 1}` : undefined} />
                    )}
                  </label>
                );
              })}
            </div>
            <div className="rows-tools">
              <button type="button" className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" title="Move up">↑</button>
              <button type="button" className="icon-btn" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down" title="Move down">↓</button>
              <button type="button" className="icon-btn danger" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} aria-label="Remove" title="Remove">×</button>
            </div>
          </li>
        ))}
      </ol>
      <p>
        <button
          type="button"
          className="btn small ghost"
          onClick={() => setRows((rs) => [...rs, { key: newKey(), v: cols.map((c) => (c.type === "select" ? c.options?.[0]?.value ?? "" : "")) }])}
        >
          + {addLabel}
        </button>
      </p>
    </div>
  );
}
