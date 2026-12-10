/** Backslashes (browsers read "/\evil.com" as "//evil.com") and control characters. */
const UNSAFE = /[\\\u0000-\u001f]/;

/**
 * A page on this site to go to next (after sign-in, sign-out, a notification...), or the fallback.
 * Blocks anything that could send someone to another site: "//evil.com", "/\evil.com",
 * full URLs, backslashes and control characters.
 */
export function safePath(n: string | null | undefined, fallback = "/hub"): string {
  if (!n || !n.startsWith("/") || n.startsWith("//") || UNSAFE.test(n)) return fallback;
  try {
    const base = "https://local.invalid";
    const u = new URL(n, base);
    const out = u.pathname + u.search + u.hash;
    // "/../..//evil.com" normalizes to "//evil.com", so check again after normalizing.
    return u.origin === base && !out.startsWith("//") && !UNSAFE.test(out) ? out : fallback;
  } catch {
    return fallback;
  }
}
