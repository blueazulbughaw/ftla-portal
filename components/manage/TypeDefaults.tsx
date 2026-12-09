"use client";

import { useEffect, useRef } from "react";

/**
 * When someone picks a different event type, switch the Sections toggles to that type's
 * usual sections. They can still change any toggle afterwards.
 */
export default function TypeDefaults({ types, fallback }: { types: { id: string; features: string[] }[]; fallback: string[] }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    const select = form?.querySelector<HTMLSelectElement>("select[name=type_id]");
    if (!form || !select) return;
    const onChange = () => {
      const on = types.find((t) => t.id === select.value)?.features ?? fallback;
      form.querySelectorAll<HTMLInputElement>("input[name=features]").forEach((box) => {
        box.checked = on.includes(box.value);
      });
    };
    select.addEventListener("change", onChange);
    return () => select.removeEventListener("change", onChange);
  }, [types, fallback]);
  return <span ref={ref} hidden />;
}
