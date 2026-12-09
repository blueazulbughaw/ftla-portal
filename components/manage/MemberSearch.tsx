"use client";

import { useMemo, useRef, useState } from "react";

export type Member = { id: string; name: string };

const initials = (n: string) => n.split(" ").map((w) => w[0]).slice(0, 2).join("");

/**
 * Search the community's members to add someone, or add any name typed in
 * (for a guest who isn't a member). Enter adds the first match, or the typed name.
 */
export default function MemberSearch({ members, taken = [], label, onPick }: { members: Member[]; taken?: string[]; label: string; onPick: (name: string) => void }) {
  const [q, setQ] = useState("");
  const box = useRef<HTMLInputElement>(null);
  const t = q.trim();
  const matches = useMemo(() => {
    const low = t.toLowerCase();
    if (!low) return [];
    return members.filter((m) => m.name.toLowerCase().includes(low) && !taken.includes(m.name)).slice(0, 8);
  }, [t, members, taken]);
  const exact = matches.some((m) => m.name.toLowerCase() === t.toLowerCase());
  const pick = (name: string) => {
    onPick(name);
    setQ("");
    // Tell autosave something changed (adding with Enter has no click).
    setTimeout(() => box.current?.dispatchEvent(new Event("change", { bubbles: true })), 50);
  };

  return (
    <div className="member-search">
      <label className="pp-search">
        <span className="rows-label">{label}</span>
        <input
          ref={box}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && t) {
              e.preventDefault();
              pick(matches[0]?.name ?? t);
            }
          }}
          placeholder="Search your members, or type a name"
          autoComplete="off"
        />
      </label>
      {t && (
        <ul className="pp-results">
          {matches.map((m) => (
            <li key={m.id}>
              <button type="button" className="pp-add" onClick={() => pick(m.name)}>
                <span className="mini-avatar">{initials(m.name)}</span>
                {m.name}
                <span className="pp-plus">Member · + Add</span>
              </button>
            </li>
          ))}
          {!exact && !taken.includes(t) && (
            <li>
              <button type="button" className="pp-add pp-free" onClick={() => pick(t)}>
                <span className="mini-avatar">{initials(t)}</span>
                Add &quot;{t}&quot; by name
                <span className="pp-plus">Not a member · + Add</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
