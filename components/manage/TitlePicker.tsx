"use client";

import { useRef, useState } from "react";

const ADD = "__add__";

/**
 * A member's leader title: pick one from the list and it saves right away.
 * The last choice, "Add a new title", opens a box under the list to type a new one.
 */
export default function TitlePicker({ value, titles, name, hidden, action }: { value: string; titles: string[]; name: string; hidden: React.ReactNode; action: (f: FormData) => void | Promise<void> }) {
  const form = useRef<HTMLFormElement>(null);
  const [adding, setAdding] = useState(false);
  const [current, setCurrent] = useState(value);
  const options = [...new Set([...titles, ...(value ? [value] : [])])].sort((a, b) => a.localeCompare(b));

  return (
    <form ref={form} action={action} className="title-picker">
      {hidden}
      <select
        name="title"
        value={adding ? ADD : current}
        aria-label={`Leader title for ${name}`}
        onChange={(e) => {
          if (e.target.value === ADD) return setAdding(true);
          setAdding(false);
          setCurrent(e.target.value);
          // Wait for React to set the value, then save.
          requestAnimationFrame(() => form.current?.requestSubmit());
        }}
      >
        <option value="">None</option>
        {options.map((t) => <option key={t} value={t}>{t}</option>)}
        <option value={ADD}>+ Add a new title…</option>
      </select>
      {adding && (
        <span className="title-add">
          <input name="new_title" maxLength={60} placeholder="New title, like Prayer Lead" autoFocus aria-label="New title" />
          <button className="btn small">Add</button>
          <button type="button" className="linkbtn small" onClick={() => setAdding(false)}>Cancel</button>
        </span>
      )}
    </form>
  );
}
