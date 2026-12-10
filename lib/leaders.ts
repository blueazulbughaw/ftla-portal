/**
 * Where a lead's title sits in lists of leaders: City Lead, City Co-Lead, then Meetup,
 * Communications, Create and Prayer leads, then any other title, then leads without one.
 */
const ORDER: RegExp[] = [/\bcity\s+lead\b/i, /\bcity\s+co-?\s*lead\b/i, /\bmeet-?\s*up\b/i, /\bcommunicat/i, /\bcreate\b/i, /\bprayer\b/i];

export function leaderRank(title?: string | null): number {
  if (!title?.trim()) return ORDER.length + 1;
  const i = ORDER.findIndex((r) => r.test(title));
  return i === -1 ? ORDER.length : i;
}

/** A copy of the list in leader order (ties by name). */
export function byLeaderOrder<T>(list: T[], title: (x: T) => string | null | undefined, name: (x: T) => string | null | undefined): T[] {
  return [...list].sort((a, b) => leaderRank(title(a)) - leaderRank(title(b)) || (name(a) ?? "").localeCompare(name(b) ?? ""));
}
