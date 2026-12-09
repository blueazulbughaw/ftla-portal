/** The title choices a new organization starts with. Admins edit the list on the Leads page. */
export const DEFAULT_TITLES = ["City Director", "Co-Director", "Community Lead", "Event Lead", "Prayer Lead"];

/** An organization's title choices: its saved list (or the built-in one), plus any title still in use. */
export function titleList(saved: string[] | null | undefined, inUse: (string | null | undefined)[] = []): string[] {
  return [...new Set([...(saved ?? DEFAULT_TITLES), ...inUse.filter((t): t is string => !!t)])];
}
