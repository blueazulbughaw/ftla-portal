"use client";

import { useState } from "react";

type Col = { label: string; placeholder?: string; type?: "text" | "url"; span?: 1 | 2 | 3 };
type Group = { head: string[]; words: string; note: string; rows: string[][] };

const clean = (v: string) => v.replace(/\|/g, "/").replace(/\n/g, " ");
const joinParts = (p: string[]) => p.map((x) => clean(x).trim()).join(" | ").replace(/( \| )+$/, "");
const parts = (l: string) => l.split("|").map((x) => x.trim());

/** Reads the saved text: "## head | head", then "* words", "> note" and "a | b" row lines. */
function parse(text: string, headN: number, rowN: number): Group[] {
  const out: Group[] = [];
  for (const raw of text.split("\n")) {
    const l = raw.trim();
    if (!l) continue;
    if (l.startsWith("##")) {
      out.push({ head: pad(parts(l.replace(/^#+\s*/, "")), headN), words: "", note: "", rows: [] });
      continue;
    }
    if (!out.length) out.push({ head: pad([], headN), words: "", note: "", rows: [] });
    const g = out[out.length - 1];
    if (l.startsWith(">")) g.note = [g.note, l.slice(1).trim()].filter(Boolean).join(" ");
    else if (l.startsWith("*")) g.words = [g.words, l.slice(1).trim()].filter(Boolean).join(", ");
    else g.rows.push(pad(parts(l), rowN));
  }
  return out;
}
const pad = (a: string[], n: number) => Array.from({ length: n }, (_, i) => a[i] ?? "");

function serialize(groups: Group[]) {
  return groups
    .filter((g) => g.head.some((h) => h.trim()) || g.rows.some((r) => r.some((c) => c.trim())))
    .map((g) =>
      [
        `## ${joinParts(g.head)}`,
        ...(g.words.trim() ? [`* ${clean(g.words).trim()}`] : []),
        ...g.rows.filter((r) => r.some((c) => c.trim())).map(joinParts),
        ...(g.note.trim() ? [`> ${clean(g.note).trim()}`] : []),
      ].join("\n"),
    )
    .join("\n\n");
}

/**
 * A visual editor for grouped lists, like parking maps (each map has lots) or build phases (each phase has steps).
 * Each group is a card with its own fields and rows. It saves the same text the page already reads.
 */
export default function GroupsField({
  name,
  label,
  hint,
  initial,
  groupName,
  head,
  row,
  words,
  note,
}: {
  name: string;
  label: string;
  hint?: string;
  initial: string;
  groupName: string;
  head: Col[];
  row: { name: string; cols: Col[] };
  words?: { label: string; placeholder?: string };
  note?: { label: string; placeholder?: string };
}) {
  const [groups, setGroups] = useState<Group[]>(() => parse(initial ?? "", head.length, row.cols.length));
  const set = (i: number, g: Partial<Group>) => setGroups(groups.map((x, j) => (j === i ? { ...x, ...g } : x)));
  const move = (i: number, d: number) => {
    const n = [...groups];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    setGroups(n);
  };
  const blankGroup = (): Group => ({ head: pad([], head.length), words: "", note: "", rows: [pad([], row.cols.length)] });
  const hasContent = (g: Group) => g.head.some((h) => h.trim()) || g.rows.some((r) => r.some((c) => c.trim())) || g.note.trim() || g.words.trim();

  const input = (c: Col, value: string, onChange: (v: string) => void, key: string) => (
    <label key={key} data-span={c.span ?? 2}>
      {c.label}
      <input type={c.type === "url" ? "url" : "text"} value={value} placeholder={c.placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );

  return (
    <div className="groups-field">
      <span className="rows-label">{label}</span>
      {hint && <span className="soft small hint">{hint}</span>}
      <input type="hidden" name={name} value={serialize(groups)} />
      {groups.length === 0 && <p className="soft small">Nothing added yet.</p>}
      {groups.map((g, i) => (
        <div key={i} className="group-card">
          <div className="group-top">
            <b>
              {groupName} {i + 1}
            </b>
            <span className="group-tools">
              <button type="button" className="icon-btn" aria-label={`Move ${groupName} ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="icon-btn" aria-label={`Move ${groupName} ${i + 1} down`} disabled={i === groups.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Remove ${groupName} ${i + 1}`}
                onClick={() => {
                  if (hasContent(g) && !confirm(`Remove ${groupName.toLowerCase()} ${i + 1} and everything in it?`)) return;
                  setGroups(groups.filter((_, j) => j !== i));
                }}
              >
                ×
              </button>
            </span>
          </div>
          <div className="rows-cells">{head.map((c, k) => input(c, g.head[k], (v) => set(i, { head: g.head.map((x, j) => (j === k ? v : x)) }), `h${k}`))}</div>
          {words && (
            <label>
              {words.label}
              <input value={g.words} placeholder={words.placeholder} onChange={(e) => set(i, { words: e.target.value })} />
            </label>
          )}
          <div className="group-rows">
            {g.rows.map((r, ri) => (
              <div key={ri} className="group-row">
                <div className="rows-cells">{row.cols.map((c, k) => input(c, r[k], (v) => set(i, { rows: g.rows.map((x, j) => (j === ri ? x.map((y, n) => (n === k ? v : y)) : x)) }), `r${k}`))}</div>
                <button type="button" className="icon-btn" aria-label={`Remove ${row.name.toLowerCase()} ${ri + 1}`} onClick={() => set(i, { rows: g.rows.filter((_, j) => j !== ri) })}>×</button>
              </div>
            ))}
            <button type="button" className="btn small ghost-plain" onClick={() => set(i, { rows: [...g.rows, pad([], row.cols.length)] })}>
              + Add {row.name.toLowerCase()}
            </button>
          </div>
          {note && (
            <label>
              {note.label}
              <input value={g.note} placeholder={note.placeholder} onChange={(e) => set(i, { note: e.target.value })} />
            </label>
          )}
        </div>
      ))}
      <button type="button" className="btn small" onClick={() => setGroups([...groups, blankGroup()])}>
        + Add {groupName.toLowerCase()}
      </button>
    </div>
  );
}
