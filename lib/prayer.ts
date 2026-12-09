import type { SupabaseClient } from "@supabase/supabase-js";

/** Someone who prayed, as everyone in the community sees them: a name and a photo, never the words. */
export type Prayer = { name: string; avatar: string | null };

/** A prayer as the requester sees it, with the words and any thank-you they sent. */
export type PrayerForMe = Prayer & { id: string; message: string | null; created_at: string; thanks: string | null; thanks_named: boolean };

/** One prayer request, already filtered by the database to what the signed-in person may see. */
export type PrayerRequest = {
  id: string;
  org_slug: string;
  org_name: string;
  body: string;
  created_at: string;
  answered_at: string | null;
  is_mine: boolean;
  show_name: boolean;
  /** Null when the requester chose not to show their name. */
  author_name: string | null;
  author_avatar: string | null;
  prayed_by: Prayer[];
  i_prayed: boolean;
  my_message: string | null;
  /** A thank-you the requester sent me for praying. */
  my_thanks: string | null;
  /** Who thanked me, when they showed their name. */
  thanks_from: string | null;
  /** Only on my own requests. */
  prayers: PrayerForMe[] | null;
};

/** Every prayer request in my communities. `ready` is false until the database update has been run. */
export async function loadPrayerBank(supabase: SupabaseClient): Promise<{ ready: boolean; requests: PrayerRequest[] }> {
  const { data, error } = await supabase.rpc("prayer_bank");
  if (error) return { ready: false, requests: [] };
  return { ready: true, requests: (data ?? []) as PrayerRequest[] };
}

/** "Ana, Ben and 3 others" */
export function prayedNames(people: Prayer[]): string {
  const names = people.map((p) => p.name);
  if (names.length <= 2) return names.join(" and ");
  const rest = names.length - 2;
  return `${names.slice(0, 2).join(", ")} and ${rest} ${rest === 1 ? "other" : "others"}`;
}

export const PRAYER_SETUP =
  "Community Prayers needs a database update. Ask your admin to run supabase/updates/2026-12-prayer-bank.sql in the Supabase SQL Editor.";
