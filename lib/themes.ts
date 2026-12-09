// ============================================================
// Organization themes. Everyone picks a preset and an accent color.
// With the custom_branding add-on, an organization can set every color,
// a font, a logo and extra CSS.
// ============================================================

export type Theme = {
  preset?: string;
  accent?: string;
  // Custom branding only:
  bg?: string;
  surface?: string;
  fg?: string;
  link?: string;
  /** Button fill. Its text turns black or white to stay readable. */
  button?: string;
  font?: string;
  logo?: string;
  /** Light (the default), dark, or follow each visitor's device. */
  mode?: ColorMode;
  css?: string;
};

export type ColorMode = "light" | "dark" | "system";
export const COLOR_MODES: { key: ColorMode; label: string; help: string }[] = [
  { key: "light", label: "Light", help: "Light background for everyone." },
  { key: "dark", label: "Dark", help: "Dark background for everyone." },
  { key: "system", label: "Match each visitor's device", help: "Dark for people whose phone or computer is set to dark mode." },
];

/** The dark colors. Custom branding colors still win over these. */
const DARK = "--deep-bg:var(--yellow);--deep-fg:var(--on-fill);--deep-text:var(--on-fill);--bg:#16160c;--surface:#222218;--surface-2:#2e2e23;--fg:#f5f0f0;--fg-soft:#b7b2a6;--line:#34342a;--link:#ff9572;--focus:#8adfff;--hero-end:#3a3410;color-scheme:dark";

type Preset = { key: string; label: string; accent: string; soft: string; link: string; bg?: string; surface?: string; fg?: string };

export const PRESETS: Preset[] = [
  { key: "faithtech", label: "FaithTech yellow", accent: "#ffd700", soft: "#ffef7a", link: "#b83a16" },
  { key: "ocean", label: "Ocean", accent: "#8adfff", soft: "#c9f0ff", link: "#0b6e94" },
  { key: "garden", label: "Garden", accent: "#bae386", soft: "#dcf2c2", link: "#3d6b12" },
  { key: "sunset", label: "Sunset", accent: "#ff9a62", soft: "#ffd0b3", link: "#b0361a" },
  { key: "grape", label: "Grape", accent: "#c9a7ff", soft: "#e6d8ff", link: "#5b2fa8" },
  { key: "rose", label: "Rose", accent: "#ffadc6", soft: "#ffd9e5", link: "#a3224b" },
  { key: "night", label: "Night", accent: "#ffd700", soft: "#4a4630", link: "#ffcf5c", bg: "#121212", surface: "#1e1e1e", fg: "#f3f3f3" },
];

/** Accent colors anyone can pick, on top of the preset's own. */
export const ACCENTS = ["#ffd700", "#f05228", "#bae386", "#8adfff", "#c9a7ff", "#ffadc6", "#ff9a62", "#5eead4"];

export const FONTS = ["Inter", "DM Sans", "Poppins", "Lora", "Merriweather", "Space Grotesk", "Nunito"];

const HEX = /^#[0-9a-f]{6}$/i;
export const hex = (v: unknown) => (typeof v === "string" && HEX.test(v) ? v : undefined);

/** Mixes a color toward white, for the soft accent. */
function soften(c: string, amount = 0.55) {
  const n = parseInt(c.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.round(x + (255 - x) * amount));
  return `#${ch.map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/** Black or near-black text on light fills, white on dark ones. */
function onFill(c: string) {
  const n = parseInt(c.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#16160c" : "#ffffff";
}

/** The name of the cookie that keeps a person's own light or dark choice on this device. */
export const MODE_COOKIE = "color_mode";
/** A person's own choice, or undefined to follow each organization. */
export const userMode = (v: string | undefined): ColorMode | undefined => (v === "light" || v === "dark" || v === "system" ? v : undefined);

/** The CSS that switches the page to dark, for a mode. Empty for light. */
export const modeCss = (mode: ColorMode | undefined) =>
  mode === "dark" ? `:root{${DARK}}` : mode === "system" ? `@media (prefers-color-scheme: dark){:root{${DARK}}}` : "";

/**
 * The CSS for an organization's pages. Returns "" for the default look.
 * `chosen` is the visitor's own light or dark choice, which wins over the organization's.
 */
export function themeCss(theme: Theme | null | undefined, custom: boolean, chosen?: ColorMode): string {
  const own = theme?.mode ?? "light";
  const m = chosen ?? own;
  // The visitor picked a different mode than the organization designed for, so the
  // organization's own background and text colors (made for its mode) are left out.
  const sameMode = m === own;
  // Color mode comes first, so a preset or custom colors below can still change any color.
  const mode = modeCss(m);
  if (!theme) return mode;
  if (!theme.preset && !theme.accent && !custom) return mode;
  const p = PRESETS.find((x) => x.key === theme.preset) ?? PRESETS[0];
  const accent = hex(theme.accent) ?? p.accent;
  const soft = theme.accent ? soften(accent) : p.soft;
  const fill = onFill(accent);
  const vars: Record<string, string> = {
    "--yellow": accent,
    "--yellow-soft": soft,
    "--on-fill": fill,
    // Text on the soft accent, which can be light or (in dark presets) dark.
    "--on-soft": onFill(soft),
  };
  // A dark accent: strong chips use the accent itself with white text, and buttons
  // on accent banners turn white with dark text.
  if (fill === "#ffffff") Object.assign(vars, { "--deep-bg": accent, "--deep-fg": "#ffffff", "--deep-text": "#ffffff", "--on-fill-2": "#16160c" });
  // A light preset's link color is too dark to read in dark mode, so it only applies in light.
  let lightLink = "";
  const darkPreset = Boolean(p.bg) && m !== "light";
  if (darkPreset || m === "light") vars["--link"] = p.bg && !darkPreset ? PRESETS[0].link : p.link;
  else if (m === "system") lightLink = `@media (prefers-color-scheme: light){:root{--link:${p.link}}}`;
  if (darkPreset) Object.assign(vars, { "--deep-bg": accent, "--deep-fg": fill, "--deep-text": fill, "--bg": p.bg, "--surface": p.surface!, "--surface-2": p.surface!, "--fg": p.fg!, "--fg-soft": "#b5b5b5", "--line": "#333333" });
  if (custom) {
    if (sameMode && hex(theme.bg)) vars["--bg"] = theme.bg!;
    if (sameMode && hex(theme.surface)) vars["--surface"] = vars["--surface-2"] = theme.surface!;
    if (sameMode && hex(theme.fg)) vars["--fg"] = theme.fg!;
    if (sameMode && hex(theme.link)) vars["--link"] = theme.link!;
    if (theme.font && FONTS.includes(theme.font)) vars["--font"] = `"${theme.font}", system-ui, sans-serif`;
  }
  let css = mode + lightLink + `:root{${Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(";")}}`;
  // A chosen button color applies everywhere, banners included.
  const button = custom ? hex(theme.button) : undefined;
  if (button) css += `:root,.hero{--btn:${button};--on-btn:${onFill(button)}}`;
  // Custom CSS can't close the style tag or load outside files.
  if (custom && theme.css) css += theme.css.replace(/<\/?style/gi, "").replace(/@import/gi, "").slice(0, 8000);
  return css;
}

export const fontHref = (theme: Theme | null | undefined, custom: boolean) =>
  custom && theme?.font && theme.font !== "Inter" && FONTS.includes(theme.font)
    ? `https://fonts.googleapis.com/css2?family=${encodeURIComponent(theme.font).replace(/%20/g, "+")}:wght@400;600;700&display=swap`
    : null;

// ---------- Text size: a per-device choice on My Settings ----------
export const TEXT_COOKIE = "text_size";
export const TEXT_SIZES = [
  { key: "normal", label: "Normal", zoom: 1 },
  { key: "large", label: "Large", zoom: 1.15 },
  { key: "larger", label: "Larger", zoom: 1.3 },
  { key: "largest", label: "Largest", zoom: 1.5 },
] as const;
export type TextSize = (typeof TEXT_SIZES)[number]["key"];
export const userTextSize = (v: string | undefined): TextSize => (TEXT_SIZES.some((t) => t.key === v) ? (v as TextSize) : "normal");
/** Scales the whole page, so every size (even ones set in pixels) grows together and still reflows to fit. */
export const textSizeCss = (size: TextSize) => {
  const z = TEXT_SIZES.find((t) => t.key === size)!.zoom;
  return z === 1 ? "" : `html{zoom:${z}}`;
};
