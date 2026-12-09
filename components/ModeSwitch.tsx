"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const COOKIE = "color_mode";
type Choice = "org" | "light" | "dark" | "system";

/** Saves the choice on this device for a year. "org" clears it, so each organization's own look shows. */
function save(choice: Choice) {
  document.cookie = choice === "org" ? `${COOKIE}=; path=/; max-age=0; samesite=lax` : `${COOKIE}=${choice}; path=/; max-age=31536000; samesite=lax`;
}

const isDarkNow = () => getComputedStyle(document.documentElement).colorScheme.includes("dark");

/** The sun/moon button in the top bar: switches between light and dark. */
export function ModeToggle() {
  const router = useRouter();
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => setDark(isDarkNow()), []);
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      type="button"
      className="mode-toggle"
      aria-label={label}
      title={label}
      onClick={() => {
        save(isDarkNow() ? "light" : "dark");
        router.refresh();
        setTimeout(() => setDark(isDarkNow()), 300);
      }}
    >
      {dark ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
      )}
    </button>
  );
}

const CHOICES: { key: Choice; label: string; help: string }[] = [
  { key: "org", label: "Each community's look", help: "Light or dark, as each organization chose." },
  { key: "light", label: "Light", help: "Always light." },
  { key: "dark", label: "Dark", help: "Always dark." },
  { key: "system", label: "Match my device", help: "Dark when your phone or computer is in dark mode." },
];

/** Small pictures of each look: a page with a bar and two lines. */
const PREVIEW: Record<Choice, [string, string][]> = {
  org: [["#ffffff", "#ffd700"], ["#16160c", "#ffd700"]],
  light: [["#ffffff", "#ffd700"]],
  dark: [["#16160c", "#ffd700"]],
  system: [["#ffffff", "#ffd700"], ["#16160c", "#ffd700"]],
};

/** The Appearance setting on My Settings: one row per choice, radio on the left, words stacked. */
export function ModeChoice({ current }: { current?: string }) {
  const router = useRouter();
  const [value, setValue] = useState<Choice>((current as Choice) || "org");
  return (
    <fieldset className="appearance">
      <legend className="sr-only">Appearance</legend>
      {CHOICES.map((c) => (
        <label key={c.key} className={`mode-option${value === c.key ? " on" : ""}`}>
          <input
            type="radio"
            name="color_mode"
            value={c.key}
            checked={value === c.key}
            onChange={() => {
              setValue(c.key);
              save(c.key);
              router.refresh();
            }}
          />
          <span className="mode-text">
            <b>{c.label}</b>
            <span>{c.help}</span>
          </span>
          <span className="mode-preview" aria-hidden="true">
            {PREVIEW[c.key].map(([bg, accent], i) => (
              <i key={i} style={{ background: bg }}>
                <em style={{ background: accent }} />
                <u style={{ background: bg === "#ffffff" ? "#d8d4cc" : "#4a4a3c" }} />
              </i>
            ))}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
