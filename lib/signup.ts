// ============================================================
// The questions everyone answers the first time they sign in: which part of the LA area
// they're in, how they heard about FaithTech, and what they do (pick any).
// Admins edit the choices in the admin under Settings > Sign-up questions.
// ============================================================

import { HOME_ORG_SLUG } from "./data";
import type { createClient } from "./supabase/server";

export const DEFAULT_REGIONS = [
  "Downtown LA",
  "Westside (Santa Monica, Culver City, Venice)",
  "Hollywood and Mid-City",
  "Central LA (Koreatown, Echo Park, Silver Lake)",
  "East LA",
  "Northeast LA (Highland Park, Eagle Rock)",
  "San Fernando Valley",
  "San Gabriel Valley",
  "Pasadena and Glendale",
  "Santa Clarita Valley",
  "Antelope Valley",
  "South Bay (Torrance, Redondo, El Segundo)",
  "South LA",
  "Long Beach",
  "Gateway Cities (Downey, Norwalk, Whittier)",
  "Orange County",
  "Inland Empire",
  "Ventura County",
  "Outside Southern California",
];

export const DEFAULT_SOURCES = [
  "A friend or coworker",
  "My church",
  "Luma",
  "Instagram",
  "LinkedIn",
  "Meetup",
  "A FaithTech event in another city",
  "FaithTech website or newsletter",
  "A partner organization",
  "Search engine",
  "Other",
];

export const DEFAULT_WORK = [
  "Developer or engineer",
  "Designer",
  "Product or project manager",
  "Data or AI",
  "IT or infrastructure",
  "Founder or entrepreneur",
  "Pastor or church worker",
  "Ministry or nonprofit leader",
  "Business or operations",
  "Marketing or communications",
  "Educator",
  "Student",
  "Other",
];

export type SignupOptions = { regions: string[]; sources: string[]; work: string[] };

/** The choices, from FaithTech LA's settings, or the built-in lists when none are saved. */
export async function signupOptions(supabase: Awaited<ReturnType<typeof createClient>>): Promise<SignupOptions> {
  const { data } = await supabase.from("organizations").select("signup_questions").eq("slug", HOME_ORG_SLUG).maybeSingle();
  const q = (data?.signup_questions ?? {}) as Partial<SignupOptions>;
  return {
    regions: q.regions?.length ? q.regions : DEFAULT_REGIONS,
    sources: q.sources?.length ? q.sources : DEFAULT_SOURCES,
    work: q.work?.length ? q.work : DEFAULT_WORK,
  };
}

/** One choice per line, trimmed, no blanks or repeats. */
export const parseChoices = (text: string) =>
  [...new Set(text.split(/\r?\n/).map((l) => l.trim().slice(0, 80)).filter(Boolean))].slice(0, 60);
