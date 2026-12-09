"use client";

import { useRef } from "react";

/** A text box that saves its form by itself when you leave it or press Enter, if it changed. */
export default function AutoSaveInput({ name, defaultValue, label, maxLength, required, placeholder }: { name: string; defaultValue: string; label: string; maxLength?: number; required?: boolean; placeholder?: string }) {
  const saved = useRef(defaultValue);
  const save = (input: HTMLInputElement) => {
    const v = input.value.trim();
    if (!v && required) {
      input.value = saved.current; // never save an empty name
      return;
    }
    if (v === saved.current) return;
    saved.current = v;
    input.form?.requestSubmit();
  };
  return (
    <input
      name={name}
      defaultValue={defaultValue}
      aria-label={label}
      maxLength={maxLength}
      required={required}
      placeholder={placeholder}
      onBlur={(e) => save(e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          save(e.currentTarget);
        }
      }}
    />
  );
}
