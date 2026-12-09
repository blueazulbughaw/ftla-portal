"use client";

import { useMemo, useState } from "react";

export type Member = { id: string; name: string };
type Pick = { name: string; role: string; focus: string };

const ROLES = ["Mentor", "Judge", "Mentor and judge"];

/** "Mentor · Product design" -> { role: "Mentor", focus: "Product design" }. */
function parse(initial: string): Pick[] {
  return initial
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [name = "", rest = ""] = l.split("|").map((x) => x.trim());
      const [role = "Mentor", ...focus] = rest.split("·").map((x) => x.trim());
      return { name, role: ROLES.includes(role) ? role : "Mentor", focus: ROLES.includes(role) ? focus.join(" · ") : rest };
    })
    .filter((p) => p.name);
}

/**
 * Mentors and judges, picked from the community's members with a search box.
 * Saves as "Name | Role · Focus" lines in a hidden field, which the event page lists.
 */
export default function PeoplePicker({ name, members, initial = "" }: { name: string; members: Member[]; initial?: string }) {
  const [picked, setPicked] = useState<Pick[]>(() => parse(initial));
  const [q, setQ] = useState("");
  const value = picked.map((p) => `${p.name.replace(/\|/g, "/")} | ${[p.role, p.focus.replace(/\|/g, "/")].filter(Boolean).join(" · ")}`).join("\n");
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return members.filter((m) => m.name.toLowerCase().includes(t) && !picked.some((p) => p.name === m.name)).slice(0, 8);
  }, [q, members, picked]);
  const set = (i: number, patch: Partial<Pick>) => setPicked((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  return (
    <div className="people-picker">
      <textarea name={name} value={value} readOnly hidden />
      <label className="pp-search">
        <span className="rows-label">Add a mentor or judge from your members</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" autoComplete="off" />
      </label>
      {q.trim() && (
        <ul className="pp-results">
          {matches.length === 0 && <li className="soft small">No member matches &quot;{q}&quot;.</li>}
          {matches.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="pp-add"
                onClick={() => {
                  setPicked((ps) => [...ps, { name: m.name, role: "Mentor", focus: "" }]);
                  setQ("");
                }}
              >
                <span className="mini-avatar">{m.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
                {m.name}
                <span className="pp-plus">+ Add</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {picked.length === 0 ? (
        <p className="soft small">No mentors or judges yet.</p>
      ) : (
        <ul className="pp-list">
          {picked.map((p, i) => (
            <li key={p.name}>
              <span className="mini-avatar">{p.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
              <b className="pp-name">{p.name}</b>
              <select value={p.role} onChange={(e) => set(i, { role: e.target.value })} aria-label={`${p.name}'s role`}>
                {ROLES.map((r) => <option key={r}>{r}</option>)}
              </select>
              <input value={p.focus} onChange={(e) => set(i, { focus: e.target.value })} placeholder="Focus (optional), like Product design" aria-label={`${p.name}'s focus`} maxLength={80} />
              <button type="button" className="icon-btn danger" onClick={() => setPicked((ps) => ps.filter((_, j) => j !== i))} aria-label={`Remove ${p.name}`}>×</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
