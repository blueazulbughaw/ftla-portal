// The event form uses plain text boxes: one item per line, parts separated by " | ".
// These helpers turn those lines into the event's details and back again.

import type { EventDetails } from "./data";
import { DEFAULT_SESSION_KINDS } from "./hub";

const lines = (s: string) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const parts = (l: string) => l.split("|").map((p) => p.trim());
const id = (s: string, i: number) => (s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "item") + "-" + i;

/** "9:30" or "9:30 AM" or "13:30" -> "09:30" / "13:30". */
function hhmm(t: string): string {
  const m = t.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return "";
  let h = Number(m[1]);
  if (m[3]) h = (h % 12) + (m[3].toLowerCase() === "pm" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${m[2] ?? "00"}`;
}

export const FORMATS = {
  sessions: "9:00 AM - 9:30 AM | Title | Session type | Room | Speaker | Short description",
  speakers: "Name | Title or company | Short bio | Link",
  parking: "Lot name | Price | Details",
  meals: "12:30 PM | Lunch | Details",
  tracks: "Track name | What teams build | Short label | Link to the brief",
  perks: "Perk name | Details",
  onTheDay: "Title | Details",
  artifacts: "Title | Link | Short description | team (only your team sees it)",
  activities: "Title | Form link | Short note",
  partners: "Organization name | Website",
  survey: "Question | rating, choice, multi or text | Choice 1, Choice 2 | required",
};

/** Other organizations bringing the event: "Name | Website". The website is optional. */
export function parsePartners(text: string): { name: string; url?: string }[] {
  return lines(text)
    .map((l) => {
      const [name = "", link = ""] = parts(l);
      const url = link && !/^https?:\/\//i.test(link) ? `https://${link}` : link;
      return { name: name.slice(0, 120), url: url || undefined };
    })
    .filter((p) => p.name)
    .slice(0, 20);
}

export const partnersToText = (p: { name: string; url?: string }[] = []) => p.map((x) => (x.url ? `${x.name} | ${x.url}` : x.name)).join("\n");

/** Activity forms: "Title | Form link | Short note", like "Potluck dish sign-up | https://forms.gle/... | Bring enough for 6". */
export function parseActivities(text: string): { title: string; url: string; note?: string }[] {
  return lines(text)
    .map((l) => {
      const [title = "", link = "", note = ""] = parts(l);
      const url = link && !/^https?:\/\//i.test(link) ? `https://${link}` : link;
      return { title: title || "Activity", url, note: note || undefined };
    })
    .filter((a) => a.url)
    .slice(0, 30);
}

export const activitiesToText = (a: { title: string; url: string; note?: string }[] = []) =>
  a.map((x) => [x.title, x.url, x.note ?? ""].join(" | ").replace(/( \| )+$/, "")).join("\n");

export function parseSessions(text: string, kinds: string[] = DEFAULT_SESSION_KINDS): EventDetails["sessions"] {
  return lines(text).map((l, i) => {
    const [time = "", title = "", kind = "", room = "", speaker = "", description = ""] = parts(l);
    const [a = "", b = ""] = time.split(/\s*[-–]\s*/);
    const k = kind.toLowerCase();
    return {
      id: id(title, i),
      start: hhmm(a),
      end: hhmm(b),
      title: title || "Session",
      kind: kinds.includes(k) ? k : kinds[0] ?? "talk",
      room: room || undefined,
      speaker: speaker || undefined,
      description: description || undefined,
    };
  });
}

export function sessionsToText(s: EventDetails["sessions"] = []): string {
  const t = (x: string) => {
    if (!x) return "";
    const [h, m] = x.split(":").map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  };
  return s.map((x) => [`${t(x.start)}${x.end ? ` - ${t(x.end)}` : ""}`, x.title, x.kind, x.room ?? "", x.speaker ?? "", x.description ?? ""].join(" | ").replace(/( \| )+$/, "")).join("\n");
}

export const parseSpeakers = (text: string) =>
  lines(text).map((l) => {
    const [name = "", title = "", bio = "", url = ""] = parts(l);
    return { name, title: title || undefined, bio: bio || undefined, url: url || undefined };
  });
export const speakersToText = (s: EventDetails["speakers"] = []) => s.map((x) => [x.name, x.title ?? "", x.bio ?? "", x.url ?? ""].join(" | ").replace(/( \| )+$/, "")).join("\n");

export const parseParking = (text: string) =>
  lines(text).map((l) => {
    const [name = "", price = "", body = ""] = parts(l);
    return { name, price: price || undefined, body };
  });
export const parkingToText = (s: EventDetails["parking"] = []) => s.map((x) => [x.name, x.price ?? "", x.body].join(" | ")).join("\n");

export const parseMeals = (text: string) =>
  lines(text).map((l) => {
    const [time = "", title = "", body = ""] = parts(l);
    return { time, title, body };
  });
export const mealsToText = (s: { time: string; title: string; body: string }[] = []) => s.map((x) => [x.time, x.title, x.body].join(" | ")).join("\n");

export const parsePairs = (text: string) =>
  lines(text).map((l) => {
    const [name = "", ...rest] = parts(l);
    return { name, body: rest.join(" | ") };
  });
export const pairsToText = (s: { name?: string; title?: string; body: string }[] = []) => s.map((x) => [x.name ?? x.title ?? "", x.body].join(" | ")).join("\n");

export const parseList = (text: string) => lines(text);
export const listToText = (s: string[] = []) => s.join("\n");

const fullUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);
export const parseArtifacts = (text: string): EventDetails["artifacts"] =>
  lines(text)
    .map((l) => {
      const [title = "", url = "", description = "", flag = ""] = parts(l);
      return { title, url: url ? fullUrl(url) : "", description: description || undefined, adminOnly: /^(team|admin|private)$/i.test(flag) || undefined };
    })
    .filter((a) => a.title && a.url);
export const artifactsToText = (s: EventDetails["artifacts"] = []) =>
  s.map((a) => [a.title, a.url, a.description ?? "", a.adminOnly ? "team" : ""].join(" | ").replace(/( \| )+$/, "")).join("\n");

export type SurveyQuestion = { id: string; label: string; type: "rating" | "choice" | "multi" | "text"; options?: string[]; required?: boolean };

const SURVEY_TYPES = ["rating", "choice", "multi", "text"] as const;

/**
 * Survey questions: "Question | type | choices | required", one per line. Types: rating (1 to 5 stars),
 * choice (pick one), multi (pick any), text (written answer). Choices are separated by commas.
 * A question's id comes from its wording, so rewording it starts a new question in the report.
 */
export function parseSurveyQuestions(text: string): SurveyQuestion[] {
  const seen = new Set<string>();
  return lines(text)
    .map((l) => {
      const [label = "", rawType = "", choices = "", req = ""] = parts(l);
      const type = (SURVEY_TYPES as readonly string[]).includes(rawType.toLowerCase()) ? (rawType.toLowerCase() as SurveyQuestion["type"]) : "text";
      let id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "q";
      while (seen.has(id)) id += "-2";
      seen.add(id);
      const options = type === "choice" || type === "multi" ? choices.split(",").map((c) => c.trim()).filter(Boolean).slice(0, 20) : undefined;
      return { id, label: label.slice(0, 200), type, options, required: /^(required|yes|y)$/i.test(req) || undefined };
    })
    .filter((q) => q.label && (!q.options || q.options.length > 0))
    .slice(0, 30);
}

export const surveyToText = (qs: SurveyQuestion[] = []) =>
  qs.map((q) => [q.label, q.type, (q.options ?? []).join(", "), q.required ? "required" : ""].join(" | ").replace(/( \| )+$/, "")).join("\n");

/** A starter survey for a new event. */
export const STARTER_SURVEY = [
  "How would you rate the event overall? | rating | | required",
  "What was most meaningful to you? | text",
  "What should we do differently next time? | text",
  "Would you come to another FaithTech LA event? | choice | Yes, Maybe, No",
  "How would you like to get involved? | multi | Volunteer, Speak or lead a session, Join a build team, Pray for the community, Sponsor or partner",
].join("\n");

/** Tracks: "Name | What teams build | Short label | Link to the brief". */
export const parseTracks = (text: string) =>
  lines(text).map((l) => {
    const [name = "", body = "", short = "", url = ""] = parts(l);
    return { name, body, short: short || undefined, url: url ? (/^https?:\/\//i.test(url) ? url : `https://${url}`) : undefined };
  });
export const tracksToText = (t: { name: string; body: string; short?: string; url?: string }[] = []) =>
  t.map((x) => [x.name, x.body, x.short ?? "", x.url ?? ""].join(" | ").replace(/( \| )+$/, "")).join("\n");
