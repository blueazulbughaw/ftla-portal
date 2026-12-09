"use client";

import { useRef } from "react";

/** A text box for the few nested parts (parking maps, phases), with a button that fills in a worked example to edit. */
export default function ExampleText({ name, label, defaultValue, example, rows = 8, hint }: { name: string; label: string; defaultValue?: string; example: string; rows?: number; hint?: string }) {
  const box = useRef<HTMLTextAreaElement>(null);
  return (
    <label>
      {label}
      <textarea ref={box} name={name} rows={rows} defaultValue={defaultValue} placeholder={example} />
      <span className="row">
        <button
          type="button"
          className="btn small ghost"
          onClick={() => {
            const b = box.current;
            if (!b) return;
            if (b.value.trim() && !confirm("Replace what's in this box with the example?")) return;
            b.value = example;
            b.focus();
          }}
        >
          Fill in an example
        </button>
        {hint && <span className="soft small">{hint}</span>}
      </span>
    </label>
  );
}
