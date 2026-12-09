/** Web addresses the site itself uses, so no organization can take them. */
export const RESERVED_SLUGS = ["admin", "api", "auth", "c", "ch-admin", "events", "hub", "join", "login", "logout", "manage", "new", "o", "orgs", "privacy", "terms", "settings", "signup", "start", "welcome", "help", "about", "_next", "static", "public", "favicon-ico", "robots-txt", "sitemap-xml"];

/** The organization a page belongs to, from its path (/ftla/events/x gives "ftla"). */
export function orgFromPath(path: string): string | null {
  const first = path.split("/")[1] ?? "";
  return /^[a-z0-9][a-z0-9-]*$/.test(first) && !RESERVED_SLUGS.includes(first) ? first : null;
}

/** A safe organization slug from a form or cookie, or null. */
export function cleanOrgSlug(v: unknown): string | null {
  const s = String(v ?? "").trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]{0,59}$/.test(s) && !RESERVED_SLUGS.includes(s) ? s : null;
}
