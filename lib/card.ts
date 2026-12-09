import { createClient } from "@/lib/supabase/server";

export type Card = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  contact_email: string | null;
  phone: string | null;
  linkedin_url: string | null;
  website_url: string | null;
  headline: string | null;
  skills: string[] | null;
  interests: string[] | null;
  region: string | null;
  work?: string[] | null;
  serve?: string[] | null;
  contact_to_volunteer?: boolean | null;
};

/**
 * A member's contact card. Admins of an organization the member belongs to see everything;
 * everyone else sees only what the member chose to share. `full` says which one this is.
 */
export async function loadCard(token: string): Promise<{ card: Card | null; full: boolean }> {
  const supabase = await createClient();
  // Only returns a row for admins. Before its SQL is run it errors, and we fall back to the shared card.
  const { data: fullData } = await supabase.rpc("get_full_card", { token });
  const full = Array.isArray(fullData) ? (fullData[0] as Card | undefined) : undefined;
  if (full) return { card: full, full: true };
  const { data } = await supabase.rpc("get_share_card", { token });
  return { card: Array.isArray(data) ? ((data[0] as Card | undefined) ?? null) : null, full: false };
}

const esc = (s: string) => s.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");

/** One vCard 3.0 entry phones and email apps can import. */
export function vcard(c: Card): string {
  const name = c.display_name ?? "FaithTech LA contact";
  const parts = name.trim().split(/\s+/);
  const last = parts.length > 1 ? parts.pop()! : "";
  return [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${esc(name)}`,
    `N:${esc(last)};${esc(parts.join(" "))};;;`,
    c.headline && `TITLE:${esc(c.headline)}`,
    c.contact_email && `EMAIL;TYPE=INTERNET:${esc(c.contact_email)}`,
    c.phone && `TEL;TYPE=CELL:${esc(c.phone)}`,
    c.linkedin_url && `URL:${esc(c.linkedin_url)}`,
    c.website_url && `URL:${esc(c.website_url)}`,
    c.avatar_url && /^https:\/\//.test(c.avatar_url) && `PHOTO;VALUE=URI:${c.avatar_url}`,
    c.region && `ADR;TYPE=HOME:;;;${esc(c.region)};;;`,
    "NOTE:Met through the FaithTech LA portal",
    "END:VCARD",
  ]
    .filter(Boolean)
    .join("\r\n");
}
