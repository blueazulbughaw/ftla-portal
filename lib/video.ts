/**
 * Turns a YouTube, Vimeo or Loom link into the address of its embeddable player.
 * Returns null for anything else, so only these trusted players are ever framed.
 */
export function videoEmbed(url: string | null | undefined): string | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  const id = (s: string | undefined | null) => (s && /^[\w-]{6,64}$/.test(s) ? s : null);
  if (host === "youtu.be") {
    const v = id(u.pathname.slice(1));
    return v ? `https://www.youtube-nocookie.com/embed/${v}` : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [, kind, rest] = u.pathname.split("/");
    const v = id(kind === "watch" ? u.searchParams.get("v") : ["embed", "shorts", "live"].includes(kind) ? rest : null);
    return v ? `https://www.youtube-nocookie.com/embed/${v}` : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const v = u.pathname.split("/").find((p) => /^\d{5,12}$/.test(p));
    return v ? `https://player.vimeo.com/video/${v}` : null;
  }
  if (host === "loom.com") {
    const [, kind, rest] = u.pathname.split("/");
    const v = ["share", "embed"].includes(kind) ? id(rest) : null;
    return v ? `https://www.loom.com/embed/${v}` : null;
  }
  return null;
}
