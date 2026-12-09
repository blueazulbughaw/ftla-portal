"use client";

import { useState } from "react";

/** A list of short words shown as tags, with an Add box: instead of typing "a, b, c". Saves "a, b, c". */
export default function TagsField({ name, label, hint, initial, placeholder, addLabel = "Add" }: { name: string; label: string; hint?: string; initial: string[]; placeholder?: string; addLabel?: string }) {
  const [tags, setTags] = useState(initial);
  const [draft, setDraft] = useState("");
  const add = () => {
    const words = draft.split(",").map((w) => w.trim()).filter((w) => w && !tags.some((t) => t.toLowerCase() === w.toLowerCase()));
    if (words.length) setTags([...tags, ...words]);
    setDraft("");
  };
  return (
    <div className="tags-field">
      <span className="rows-label">{label}</span>
      <input type="hidden" name={name} value={tags.join(", ")} />
      <ul className="tags-list">
        {tags.map((t, i) => (
          <li key={t} className="tag">
            {t}
            <button type="button" className="tag-x" aria-label={`Remove ${t}`} onClick={() => setTags(tags.filter((_, j) => j !== i))}>×</button>
          </li>
        ))}
        {tags.length === 0 && <li className="soft small">None yet.</li>}
      </ul>
      <div className="tags-add">
        <input
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // Enter adds the word instead of submitting the whole form.
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn small ghost-plain" onClick={add} disabled={!draft.trim()}>+ {addLabel}</button>
      </div>
      {hint && <span className="soft small hint">{hint}</span>}
    </div>
  );
}
