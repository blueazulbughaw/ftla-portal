"use client";

import { useState } from "react";
import { TEXT_SIZES } from "@/lib/themes";

/** Saves the text size on this device and applies it right away, without a reload. */
export function applyTextSize(key: string) {
  const zoom = TEXT_SIZES.find((s) => s.key === key)?.zoom ?? 1;
  document.cookie = zoom === 1 ? "text_size=; path=/; max-age=0; samesite=lax" : `text_size=${key}; path=/; max-age=31536000; samesite=lax`;
  let tag = document.getElementById("text-size");
  if (!tag) {
    tag = document.createElement("style");
    tag.id = "text-size";
    document.head.appendChild(tag);
  }
  tag.textContent = zoom === 1 ? "" : `html{zoom:${zoom}}`;
}

/** Text size choices: bigger text on every page, saved on this device. Used on My Settings and in the header. */
export default function TextSizeChoice({ current, onPick }: { current: string; onPick?: (key: string) => void }) {
  const [size, setSize] = useState(current);
  return (
    <fieldset className="text-sizes">
      <legend className="sr-only">Text size</legend>
      {TEXT_SIZES.map((s) => (
        <label key={s.key} className={`text-size ${size === s.key ? "on" : ""}`}>
          <input
            type="radio"
            name="text_size"
            value={s.key}
            checked={size === s.key}
            onChange={() => {
              setSize(s.key);
              applyTextSize(s.key);
              onPick?.(s.key);
            }}
          />
          <span className="text-size-sample" style={{ fontSize: `${16 * s.zoom}px` }} aria-hidden="true">Aa</span>
          <span>{s.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
