"use client";

import { useState } from "react";

/** The usual things to say about getting in. Tap to add or take away; anything else can be typed. */
export const ENTRY_CHOICES = ["Free to register", "Invite only", "Limited capacity", "Pay your own food", "Pay your own way", "Tickets required"];
const SEP = " · ";

/**
 * "Who can come and what it costs", shown with a ticket icon on the event page and cards.
 * Saved as one line, like "Free to register · Limited capacity".
 */
export default function EntryField({ name, initial, form }: { name: string; initial?: string | null; form?: string }) {
  const [tags, setTags] = useState<string[]>(() => (initial ?? "").split(/\s*·\s*/).map((t) => t.trim()).filter(Boolean));
  const [draft, setDraft] = useState("");
  const has = (t: string) => tags.some((x) => x.toLowerCase() === t.toLowerCase());
  const toggle = (t: string) => setTags(has(t) ? tags.filter((x) => x.toLowerCase() !== t.toLowerCase()) : [...tags, t]);
  const add = () => {
    const t = draft.trim().slice(0, 40);
    if (t && !has(t)) setTags([...tags, t]);
    setDraft("");
  };
  const custom = tags.filter((t) => !ENTRY_CHOICES.some((c) => c.toLowerCase() === t.toLowerCase()));
  return (
    <fieldset className="entry-field">
      <legend>Who can come and cost <span className="soft small">(tap any that apply)</span></legend>
      <input type="hidden" name={name} value={tags.join(SEP).slice(0, 60)} form={form} />
      <div className="entry-chips">
        {[...ENTRY_CHOICES, ...custom].map((t) => (
          <button key={t} type="button" className={`entry-chip ${has(t) ? "on" : ""}`} aria-pressed={has(t)} onClick={() => toggle(t)}>
            {has(t) ? "✓ " : "+ "}
            {t}
          </button>
        ))}
      </div>
      <div className="tags-add">
        <input
          value={draft}
          form={form}
          maxLength={40}
          placeholder="Something else, like $10 at the door"
          aria-label="Add your own"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn small ghost-plain" onClick={add} disabled={!draft.trim()}>+ Add</button>
      </div>
      {tags.length > 0 && <span className="soft small hint">Shows as: 🎟 {tags.join(SEP)}</span>}
    </fieldset>
  );
}
