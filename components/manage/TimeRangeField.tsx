"use client";

import { useState } from "react";

/** "6:30 PM" or "18:30" → "18:30" for a time picker. */
function to24(h: string, m: string | undefined, ap: string) {
  let hour = Number(h) % 12;
  if (ap.toLowerCase() === "p") hour += 12;
  return `${String(hour).padStart(2, "0")}:${m ?? "00"}`;
}
/** "18:30" → "6:30 PM", the way the event page shows it. */
function to12(v: string) {
  const [h, m] = v.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
function parse(text: string): [string, string] {
  const found = [...text.matchAll(/(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?/gi)].map((m) => to24(m[1], m[2], m[3]));
  return [found[0] ?? "", found[1] ?? ""];
}

/** Start and end time pickers instead of typing "6:30 PM - 9:00 PM". Saves the same text as before. */
export default function TimeRangeField({ name, initial, form }: { name: string; initial?: string | null; form?: string }) {
  const [first, second] = parse(initial ?? "");
  const [start, setStart] = useState(first);
  const [end, setEnd] = useState(second);
  // Old free-text times that can't be read as clock times (like "All day") are kept until a time is picked.
  const keep = !first && initial ? initial : "";
  const text = start ? (end ? `${to12(start)} to ${to12(end)}` : to12(start)) : keep;
  return (
    <fieldset className="time-range">
      <legend className="sr-only">Time</legend>
      <input type="hidden" name={name} value={text} form={form} />
      <label>
        Start time
        <input type="time" form={form} value={start} onChange={(e) => setStart(e.target.value)} />
      </label>
      <span className="time-range-to" aria-hidden="true">to</span>
      <label>
        End time
        <input type="time" form={form} value={end} onChange={(e) => setEnd(e.target.value)} />
      </label>
      {keep && !start && <span className="soft small hint">Now saved as “{keep}”. Pick a time to replace it.</span>}
    </fieldset>
  );
}
