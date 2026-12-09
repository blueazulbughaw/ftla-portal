"use client";

import { useState } from "react";
import MemberSearch, { type Member } from "./MemberSearch";

export type { Member };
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
 * Mentors and judges: search the community's members, or add anyone by name.
 * Saves as "Name | Role · Focus" lines in a hidden field, which the event page lists.
 */
export default function PeoplePicker({ name, members, initial = "" }: { name: string; members: Member[]; initial?: string }) {
  const [picked, setPicked] = useState<Pick[]>(() => parse(initial));
  const value = picked.map((p) => `${p.name.replace(/\|/g, "/")} | ${[p.role, p.focus.replace(/\|/g, "/")].filter(Boolean).join(" · ")}`).join("\n");
  const set = (i: number, patch: Partial<Pick>) => setPicked((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  return (
    <div className="people-picker">
      <textarea name={name} value={value} readOnly hidden />
      <MemberSearch members={members} taken={picked.map((p) => p.name)} label="Add a mentor or judge" onPick={(n) => setPicked((ps) => [...ps, { name: n, role: "Mentor", focus: "" }])} />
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
