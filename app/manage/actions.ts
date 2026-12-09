"use server";

import { RESERVED_SLUGS } from "@/lib/slugs";
import { titleList } from "@/lib/titles";
import { isPlatformOwner, isSiteAdmin } from "@/lib/site-admin";
import { pushEnabled, sendPush, type Sub } from "@/lib/push";

// Organization tools: create an organization, manage its event types and events,
// team, add-ons and integrations. The database rules check that you're on the team.

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import { STARTER_TYPES, ALL_FEATURES, DEFAULT_FEATURES, PUBLIC_SECTIONS, type FeatureKey } from "@/lib/features";
import { HOME_ORG_SLUG, type EventDetails } from "@/lib/data";
import { copyBuiltins } from "@/lib/builtins";
import { readSections } from "@/lib/home";
import { lumaGuests } from "@/lib/luma";
import { COLOR_MODES, FONTS, PRESETS, hex, type Theme } from "@/lib/themes";
import { laLocalToIso } from "@/lib/time";
import { PLAN_TOOLS, money, planTool, type PlanTool } from "@/lib/planning";
import {
  parseList,
  parseMeals,
  parsePairs,
  parseTracks,
  parseParking,
  parseSessions,
  parseSpeakers,
  parseArtifacts,
  parseActivities,
  parsePartners,
  parseSurveyQuestions,
} from "@/lib/details-format";
import { readPage } from "@/lib/event-page";
import { cleanBuiltin, cleanCustom, parseChoices } from "@/lib/signup";

async function signedIn() {
  const user = await getUser();
  if (!user) redirect("/login?next=/manage");
  return { user, supabase: await createClient() };
}

function back(path: string, message: string, kind: "ok" | "error" = "ok"): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(message)}`);
}

const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const opt = (f: FormData, k: string, max = 300) => str(f, k, max) || null;
const url = (f: FormData, k: string) => {
  const s = str(f, k, 500);
  if (!s) return null;
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
};
/** "@FaithTech.com", "https://www.faithtech.com/" -> "faithtech.com". Empty when blank or not a domain. */
function emailDomain(raw: unknown): string {
  const d = String(raw ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/^.*@/, "").replace(/\/.*$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d) ? d.slice(0, 100) : "";
}

/** Saves a community's leaders' email domain. Fails quietly before its database update is run. */
async function saveLeaderDomain(supabase: Awaited<ReturnType<typeof createClient>>, orgId: string, formData: FormData) {
  if (!formData.has("leader_email_domain")) return;
  await supabase.from("organizations").update({ leader_email_domain: emailDomain(formData.get("leader_email_domain")) || null }).eq("id", orgId);
}

/** When a community has a leaders' email domain, a lead's email must be at it. Returns the message to show, or null. */
async function leadDomainProblem(supabase: Awaited<ReturnType<typeof createClient>>, orgId: string, email: string | null | undefined): Promise<string | null> {
  const { data } = await supabase.from("organizations").select("leader_email_domain").eq("id", orgId).maybeSingle();
  const domain = (data as { leader_email_domain?: string | null } | null)?.leader_email_domain;
  if (!domain) return null;
  return (email ?? "").toLowerCase().endsWith(`@${domain}`) ? null : `Leads must sign in with an @${domain} email. Ask them to sign in with their ${domain} account, or change the leaders' email domain in Community Settings.`;
}

export async function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

function donationLinks(f: FormData) {
  const labels = f.getAll("donate_label").map(String);
  const urls = f.getAll("donate_url").map(String);
  return urls
    .map((u, i) => ({ label: (labels[i] || "Donate").trim().slice(0, 60), url: u.trim() }))
    .filter((d) => d.url)
    .map((d) => ({ ...d, url: /^https?:\/\//i.test(d.url) ? d.url : `https://${d.url}` }));
}

// ---------- Organizations ----------

// Organizations live at /<slug>, so these addresses are kept for the site's own pages.

/** Whether a web address can be used for a new organization, checked as the leader types. */
export async function checkOrgSlug(raw: string): Promise<{ slug: string; ok: boolean; message: string }> {
  const slug = await slugify(String(raw ?? "").slice(0, 60));
  if (!slug) return { slug, ok: false, message: "" };
  if (RESERVED_SLUGS.includes(slug)) return { slug, ok: false, message: `"${slug}" is used by the site itself. Pick another web address.` };
  const supabase = await createClient();
  const { data } = await supabase.from("organizations").select("id").eq("slug", slug).maybeSingle();
  return data ? { slug, ok: false, message: `"${slug}" is already taken by another community. Try another.` } : { slug, ok: true, message: `"${slug}" is available.` };
}

export async function createOrg(formData: FormData) {
  const { user, supabase } = await signedIn();
  // Community admins start their own community and become its admin. The site admin account doesn't.
  if (await isSiteAdmin()) back("/ch-admin", "The site admin account doesn't start communities. A community's admin starts it from their own account.", "error");
  const name = str(formData, "name", 120);
  if (!name) back("/start", "Give your organization a name.", "error");
  const slug = (await slugify(str(formData, "slug", 60) || name)) || `org-${Date.now()}`;
  if (RESERVED_SLUGS.includes(slug)) back("/start", `"${slug}" is used by the site itself. Pick another web address.`, "error");
  const { data: existing } = await supabase.from("organizations").select("id").eq("slug", slug).maybeSingle();
  if (existing) back("/start", `The web address "${slug}" is already taken by another community. Try another.`, "error");
  const nonprofit = formData.get("is_nonprofit") === "yes";
  const { data: org, error } = await supabase
    .from("organizations")
    .insert({
      slug,
      name,
      about: str(formData, "about", 2000),
      website: url(formData, "website"),
      contact_email: opt(formData, "contact_email", 200),
      is_nonprofit: nonprofit,
      donation_links: nonprofit ? donationLinks(formData) : [],
      created_by: user.id,
    })
    .select("id, slug")
    .single();
  if (error || !org) {
    const taken = error?.code === "23505";
    back("/start", taken ? `The web address "${slug}" is taken. Try another.` : `Couldn't create it: ${error?.message ?? "unknown error"}. Has the database been set up?`, "error");
  }
  await supabase.from("event_types").insert(STARTER_TYPES.map((t) => ({ org_id: org.id, name: t.name, features: t.features })));
  await saveLeaderDomain(supabase, org.id, formData);
  // Whoever starts it is its admin (the database adds them). Off to their new admin.
  redirect(`/${org.slug}/admin?ok=${encodeURIComponent("Your community is ready. Share your invite link from Members, then add your first event.")}`);
}

export async function updateOrg(formData: FormData) {
  const { supabase } = await signedIn();
  const id = str(formData, "org_id", 60);
  const slug = str(formData, "org_slug", 60);
  const nonprofit = formData.get("is_nonprofit") === "yes";
  const { error } = await supabase
    .from("organizations")
    .update({
      name: str(formData, "name", 120),
      about: str(formData, "about", 2000),
      website: url(formData, "website"),
      contact_email: opt(formData, "contact_email", 200),
      is_nonprofit: nonprofit,
      donation_links: nonprofit ? donationLinks(formData) : [],
    })
    .eq("id", id);
  if (error) back(`/${slug}/admin/settings`, `Couldn't save: ${error.message}`, "error");
  await saveLeaderDomain(supabase, id, formData);
  revalidatePath(`/${slug}`);
  back(`/${slug}/admin/settings`, "Saved.");
}

// ---------- Homepage ----------

export async function saveHome(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  const sections = readSections(String(formData.get("sections_json") ?? "[]"));
  const { error } = await supabase.from("organizations").update({ home_sections: sections }).eq("id", str(formData, "org_id", 60));
  if (error) back(`/${slug}/admin/home`, `Couldn't save: ${error.message}`, "error");
  revalidatePath(`/${slug}`);
  back(`/${slug}/admin/home`, "Homepage saved.");
}

export async function resetHome(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  if (formData.get("confirm") !== "yes") back(`/${slug}/admin/home`, "Tick the box to confirm.", "error");
  await supabase.from("organizations").update({ home_sections: null }).eq("id", str(formData, "org_id", 60));
  revalidatePath(`/${slug}`);
  back(`/${slug}/admin/home`, "Back to the starter homepage.");
}

export async function addTeammate(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  const { data, error } = await supabase.rpc("add_org_member", {
    o: str(formData, "org_id", 60),
    member_email: str(formData, "email", 200),
    member_role: str(formData, "role", 20) || "organizer",
    member_chapter: opt(formData, "chapter_id", 60),
  });
  if (error) back(`/${slug}/admin/community`, error.message, "error");
  if (data === "not_found") back(`/${slug}/admin/community`, "No account with that email yet. Ask them to sign in to the portal once, then try again.", "error");
  back(`/${slug}/admin/community`, "Teammate added.");
}

export async function removeTeammate(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  const orgId = str(formData, "org_id", 60);
  const userId = str(formData, "user_id", 60);
  // Owners are admins. Never remove the last admin.
  const { data: admins } = await supabase.from("org_members").select("user_id").eq("org_id", orgId).in("role", ["owner", "admin"]);
  if ((admins ?? []).length <= 1 && (admins ?? []).some((a) => a.user_id === userId))
    back(`/${slug}/admin/community`, "Every community needs at least one Community Admin. Make someone else a Community Admin first.", "error");
  await supabase.from("org_members").delete().match({ org_id: orgId, user_id: userId });
  back(`/${slug}/admin/community`, "Removed from the organization.");
}

/** Admins make a member an organizer or admin, or move someone back to member. */
export async function setOrgRole(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  const { error } = await supabase.rpc("set_org_role", {
    o: str(formData, "org_id", 60),
    target: str(formData, "user_id", 60),
    new_role: str(formData, "role", 20),
  });
  if (error) back(`/${slug}/admin/community`, error.message, "error");
  back(`/${slug}/admin/community`, "Role updated.");
}

// ---------- Event types ----------

export async function saveType(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  const id = str(formData, "type_id", 60);
  const name = str(formData, "name", 60);
  if (!name) back(`/${slug}/admin/types`, "Give the event type a name.", "error");
  // Sections are picked on each event now. A new type starts with the basics.
  const row = id ? { name } : { name, features: DEFAULT_FEATURES };
  const { error } = id
    ? await supabase.from("event_types").update(row).eq("id", id)
    : await supabase.from("event_types").insert({ ...row, org_id: str(formData, "org_id", 60) });
  if (error) back(`/${slug}/admin/types`, `Couldn't save: ${error.message}`, "error");
  back(`/${slug}/admin/types`, id ? `Saved "${name}".` : `Added "${name}".`);
}

export async function deleteType(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  await supabase.from("event_types").delete().eq("id", str(formData, "type_id", 60));
  back(`/${slug}/admin/types`, "Event type removed. Its events keep their details but show only the basics until you pick a new type.");
}

// ---------- Events ----------

/** The speaker list from the agenda builder, checked and tidied. */
function readSpeakers(json: string): EventDetails["speakers"] {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const seen = new Set<string>();
  return raw.slice(0, 100).flatMap((r: Record<string, unknown>) => {
    const name = s(r.name, 120);
    if (!name || seen.has(name.toLowerCase())) return [];
    seen.add(name.toLowerCase());
    const u = s(r.url, 300);
    return [{ name, title: s(r.title, 160) || undefined, bio: s(r.bio, 1000) || undefined, url: u ? (/^https?:\/\//i.test(u) ? u : `https://${u}`) : undefined }];
  });
}

/** The agenda builder's items, checked and tidied. Items may overlap, and keep the order they were dragged into. */
function readSessions(json: string): EventDetails["sessions"] {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const t = (v: unknown) => (typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : "");
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  return raw
    .slice(0, 200)
    .map((r: Record<string, unknown>, i: number) => {
      const speakers = Array.isArray(r.speakers) ? [...new Set(r.speakers.map((x) => s(x, 120)).filter(Boolean))].slice(0, 20) : [];
      return {
        id: s(r.id, 60) || `s-${i}-${Date.now().toString(36)}`,
        start: t(r.start),
        end: t(r.end),
        title: s(r.title, 160) || "Session",
        kind: s(r.kind, 30).toLowerCase() || "talk",
        room: s(r.room, 80) || undefined,
        description: s(r.description, 1000) || undefined,
        speakers: speakers.length ? speakers : undefined,
        speaker: speakers.length ? speakers.join(", ") : undefined,
      };
    });
}

/** Postponed or cancelled, from the Details card. Empty means it happens as planned. */
function readStatus(formData: FormData): Pick<EventDetails, "status" | "statusNote"> {
  const v = String(formData.get("d_status") ?? "");
  const status = v === "postponed" || v === "cancelled" ? v : undefined;
  return { status, statusNote: status ? str(formData, "d_status_note", 200) || undefined : undefined };
}

/** The Details card above an event's tabs: name, date, time and place, saved on their own from any tab. */
export async function saveEventDetails(formData: FormData) {
  const { supabase } = await signedIn();
  const orgSlug = str(formData, "org_slug", 60);
  const id = str(formData, "event_id", 60);
  const backTo = str(formData, "back", 200);
  const page = backTo.startsWith(`/${orgSlug}/admin/events/${id}`) ? backTo : `/${orgSlug}/admin/events/${id}`;
  const title = str(formData, "title", 160);
  const date = str(formData, "starts_on", 10);
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) back(page, "Add a title and a date.", "error");
  // Row-level security only lets this organization's team change its events.
  const { data: cur } = await supabase.from("events").select("details").eq("id", id).maybeSingle();
  const details: EventDetails = { ...((cur?.details as EventDetails | null) ?? {}), ...readStatus(formData) };
  const { data, error } = await supabase
    .from("events")
    .update({ title, starts_on: date, time_text: str(formData, "time_text", 80), place: str(formData, "place", 160), address: str(formData, "address", 240) || null, price: str(formData, "price", 60) || null, details })
    .eq("id", id)
    .select("id");
  if (error) back(page, `Couldn't save: ${error.message}`, "error");
  if (!data?.length) back(page, "Only your community's team can change this event.", "error");
  revalidatePath(`/${orgSlug}`, "layout");
  back(page, "Details saved.");
}

type EventWrite = { ok: true; id: string; orgSlug: string; created: boolean } | { ok: false; error: string; formPath: string };

/** Saves the event form. Shared by the Save button and autosave. */
async function writeEvent(formData: FormData): Promise<EventWrite> {
  const { supabase } = await signedIn();
  const orgSlug = str(formData, "org_slug", 60);
  const orgId = str(formData, "org_id", 60);
  const id = str(formData, "event_id", 60);
  const title = str(formData, "title", 160);
  const date = str(formData, "starts_on", 10);
  const formPath = id ? `/${orgSlug}/admin/events/${id}` : `/${orgSlug}/admin/events/new`;
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: "Add a title and a date.", formPath };
  // The web address comes from the title when the event is created, and then stays put.
  let slug = await slugify(str(formData, "slug", 80));
  if (!slug && id) {
    const { data: cur } = await supabase.from("events").select("slug").eq("id", id).single();
    slug = (cur?.slug as string) ?? "";
  }
  slug = slug || (await slugify(title)) || `event-${Date.now()}`;

  // Keep details for features that aren't on the form right now, so switching types never loses data.
  let details: EventDetails = {};
  if (id) {
    const { data } = await supabase.from("events").select("details").eq("id", id).single();
    details = (data?.details as EventDetails) ?? {};
  }
  const has = (k: string) => formData.has(`d_${k}`);
  const text = (k: string) => String(formData.get(`d_${k}`) ?? "");
  if (formData.has("d_status_field")) Object.assign(details, readStatus(formData));
  if (formData.has("public_sections_field")) {
    const picked = formData.getAll("public_sections").map(String);
    details.publicSections = PUBLIC_SECTIONS.filter((k) => picked.includes(k));
  }
  if (has("transit")) Object.assign(details, { transit: text("transit") || undefined, carpool: text("carpool") || undefined, rideshare: text("rideshare") || undefined });
  if (has("parking")) details.parking = parseParking(text("parking"));
  if (has("reg_body")) details.registration = { body: text("reg_body") || undefined, steps: parseList(text("reg_steps")) };
  if (has("session_kinds")) {
    const kinds = [...new Set(text("session_kinds").split(",").map((k) => k.trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 12);
    details.sessionKinds = kinds.length ? kinds : undefined;
  }
  if (has("sessions")) details.sessions = parseSessions(text("sessions"), details.sessionKinds);
  if (has("sessions_json")) details.sessions = readSessions(text("sessions_json"));
  if (has("speakers")) details.speakers = parseSpeakers(text("speakers"));
  if (has("speakers_json")) details.speakers = readSpeakers(text("speakers_json"));
  // Anyone picked as an agenda speaker joins the event's speaker list.
  const named = new Set((details.speakers ?? []).map((x) => x.name.toLowerCase()));
  for (const n of (details.sessions ?? []).flatMap((x) => x.speakers ?? [])) {
    if (!named.has(n.toLowerCase())) {
      details.speakers = [...(details.speakers ?? []), { name: n }];
      named.add(n.toLowerCase());
    }
  }
  if (has("wifi_network"))
    details.wifi = text("wifi_network") ? { network: text("wifi_network").trim(), password: text("wifi_password").trim() || undefined, note: text("wifi_note").trim() || undefined } : undefined;
  if (has("survey_url")) {
    const u = text("survey_url").trim();
    details.survey = u ? { url: /^https?:\/\//i.test(u) ? u : `https://${u}`, label: text("survey_label").trim() || undefined, note: text("survey_note").trim() || undefined } : undefined;
  }
  if (has("meals")) details.food = { included: text("food_included") || undefined, meals: parseMeals(text("meals")) };
  if (has("tracks"))
    details.hackathon = {
      theme: text("hack_theme") || undefined,
      teamSize: text("hack_team") || undefined,
      tracks: parseTracks(text("tracks")),
      rules: parseList(text("rules")),
      judging: parseList(text("judging")),
      submissionUrl: text("submission_url") || undefined,
      resourcesUrl: text("resources_url") || undefined,
    };
  if (has("perks")) details.perks = parsePairs(text("perks")).map((p) => ({ title: p.name, body: p.body }));
  if (has("artifacts")) details.artifacts = parseArtifacts(text("artifacts"));
  if (has("activities")) details.activities = parseActivities(text("activities"));
  if (has("show_map_field")) details.showMap = formData.get("d_show_map") === "on";
  if (has("survey_questions")) {
    const qs = parseSurveyQuestions(text("survey_questions"));
    details.surveyQuestions = qs.length ? qs : undefined;
  }
  if (has("hosts_field")) {
    // Only people on this organization's team can be hosts. Names come from their profiles, not the form.
    const picked = formData.getAll("d_hosts").map(String);
    const { data: people } = await supabase.rpc("org_people", { o: orgId });
    const team = ((people ?? []) as { user_id: string; role: string; display_name: string | null; email: string | null }[]).filter((p) => p.role !== "member");
    const hosts = picked
      .map((pid) => team.find((p) => p.user_id === pid))
      .filter((p): p is (typeof team)[number] => Boolean(p))
      .map((p) => ({ id: p.user_id, name: p.display_name || (p.email ?? "").split("@")[0] }));
    details.hosts = hosts.length ? hosts : undefined;
  }
  if (has("partners")) {
    const partners = parsePartners(text("partners"));
    details.partners = partners.length ? partners : undefined;
  }
  if (formData.has("p_quick_links")) details.page = readPage((k) => String(formData.get(`p_${k}`) ?? ""));
  if (has("on_the_day")) details.onTheDay = parsePairs(text("on_the_day")).map((p) => ({ title: p.name, body: p.body }));

  const row = {
    org_id: orgId,
    type_id: opt(formData, "type_id", 60),
    slug,
    title,
    starts_on: date,
    time_text: str(formData, "time_text", 80),
    place: str(formData, "place", 160),
    address: opt(formData, "address", 240),
    summary: str(formData, "summary", 400),
    description: opt(formData, "description", 5000),
    register_url: url(formData, "register_url"),
    // Only change these when the form has them, so values set earlier are kept.
    ...(formData.has("price") ? { price: opt(formData, "price", 60) } : {}),
    ...(formData.has("register_label") ? { register_label: opt(formData, "register_label", 60) } : {}),
    ...(formData.has("luma_event_id") ? { luma_event_id: opt(formData, "luma_event_id", 60) } : {}),
    ...(formData.has("chapter_id") ? { chapter_id: opt(formData, "chapter_id", 60) } : {}),
    ...(formData.has("series_id") ? { series_id: opt(formData, "series_id", 60) } : {}),
    published: formData.get("published") === "on",
    // The sections switched on for this event (Food & drinks, Agenda, Speakers...).
    ...(formData.has("features_field")
      ? { features: formData.getAll("features").map(String).filter((f) => ALL_FEATURES.includes(f as FeatureKey)) }
      : {}),
    ...(formData.has("hub_field") ? { hub_enabled: formData.get("hub_enabled") === "on" } : {}),
    details,
  };
  const res = id
    ? await supabase.from("events").update(row).eq("id", id).select("id").single()
    : await supabase.from("events").insert(row).select("id").single();
  if (res.error) {
    const taken = res.error.code === "23505";
    return { ok: false, formPath, error: taken ? `Another event already uses the address "${slug}". If you deleted it, restore it or delete it forever from Recently deleted.` : `Couldn't save: ${res.error.message}` };
  }
  return { ok: true, id: res.data!.id, orgSlug, created: !id };
}

export async function saveEvent(formData: FormData) {
  const r = await writeEvent(formData);
  if (!r.ok) back(r.formPath, r.error, "error");
  revalidatePath("/", "layout");
  back(`/${r.orgSlug}/admin/events/${r.id}`, r.created ? "Event created. Fill in the sections below, then tick Published." : "Event saved.");
}

/** Autosave for an event that already exists: saves quietly and says whether it worked. */
export async function autosaveEvent(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  if (!str(formData, "event_id", 60)) return { ok: false, error: "Create the event first." };
  const r = await writeEvent(formData);
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}

/**
 * Moves an event to Recently deleted. It disappears from public pages and the hub right away,
 * but nothing is lost: registrations, planning and announcements stay until it is deleted forever.
 */
export async function deleteEvent(formData: FormData) {
  const { supabase } = await signedIn();
  const orgSlug = str(formData, "org_slug", 60);
  const id = str(formData, "event_id", 60);
  const from = formData.get("from") === "event" ? `/${orgSlug}/admin/events/${id}` : `/${orgSlug}/admin`;
  if (formData.get("confirm") !== "yes") back(from, "Tick the box to confirm before deleting an event.", "error");
  const { data, error } = await supabase.from("events").update({ deleted_at: new Date().toISOString() }).eq("id", id).select("title");
  if (error) back(from, `Couldn't delete it: ${error.message}`, "error");
  if (!data?.length) back(from, "Couldn't delete it. Only your organization's team can delete its events.", "error");
  revalidatePath("/", "layout");
  back(`/${orgSlug}/admin`, `"${data[0].title}" moved to Recently deleted. You can restore it from the bottom of this page.`);
}

/** Brings an event back from Recently deleted, exactly as it was. */
export async function restoreEvent(formData: FormData) {
  const { supabase } = await signedIn();
  const orgSlug = str(formData, "org_slug", 60);
  const id = str(formData, "event_id", 60);
  const { error } = await supabase.from("events").update({ deleted_at: null }).eq("id", id);
  if (error) back(`/${orgSlug}/admin`, `Couldn't restore it: ${error.message}`, "error");
  revalidatePath("/", "layout");
  back(`/${orgSlug}/admin/events/${id}`, "Event restored.");
}

/**
 * Deletes an event for good, with its registrations, planning, announcements and saved schedules.
 * Only events already in Recently deleted, and only after typing DELETE.
 */
export async function purgeEvent(formData: FormData) {
  const { supabase } = await signedIn();
  const orgSlug = str(formData, "org_slug", 60);
  const page = `/${orgSlug}/admin`;
  if (str(formData, "confirm_text", 20).toUpperCase() !== "DELETE") back(page, "Type DELETE to confirm deleting forever.", "error");
  const { data, error } = await supabase
    .from("events")
    .delete()
    .eq("id", str(formData, "event_id", 60))
    .not("deleted_at", "is", null)
    .select("id");
  if (error) back(page, `Couldn't delete it: ${error.message}`, "error");
  if (!data?.length) back(page, "Nothing was deleted. Move the event to Recently deleted first.", "error");
  revalidatePath("/", "layout");
  back(page, "Event deleted forever.");
}

/** Copies FaithTech LA's built-in events (lib/events.ts and lib/hub.ts) into the database. */
export async function importStarterEvents(formData: FormData) {
  const { supabase } = await signedIn();
  const { count, error } = await copyBuiltins(supabase, str(formData, "org_id", 60));
  if (error) back(`/${HOME_ORG_SLUG}/admin`, `Import failed: ${error}`, "error");
  revalidatePath("/", "layout");
  back(`/${HOME_ORG_SLUG}/admin`, `Checked ${count} built-in events. Any that were missing are back, and you can edit or remove them here.`);
}

// ---------- Add-ons and integrations ----------

/** Add-ons, the Luma key and webhooks belong to the Community Hub owner, not to each community. */
async function ownerOnly() {
  if (!(await isPlatformOwner())) redirect("/manage");
}

export async function setAddons(formData: FormData) {
  const { supabase } = await signedIn();
  await ownerOnly();
  const slug = str(formData, "org_slug", 60);
  const { error } = await supabase.rpc("set_org_addons", { o: str(formData, "org_id", 60), new_addons: formData.getAll("addons").map(String) });
  if (error) back(`/${slug}/admin/addons`, error.message, "error");
  revalidatePath("/", "layout");
  back(`/${slug}/admin/addons`, "Add-ons updated.");
}

export async function saveLumaKey(formData: FormData) {
  const { supabase } = await signedIn();
  await ownerOnly();
  const slug = str(formData, "org_slug", 60);
  const key = str(formData, "luma_api_key", 200);
  const { error } = await supabase.from("org_secrets").update({ luma_api_key: key || null }).eq("org_id", str(formData, "org_id", 60));
  if (error) back(`/${slug}/admin/integrations`, error.message, "error");
  back(`/${slug}/admin/integrations`, key ? "Luma key saved." : "Luma key removed.");
}

export async function newWebhookSecret(formData: FormData) {
  const { supabase } = await signedIn();
  await ownerOnly();
  const slug = str(formData, "org_slug", 60);
  await supabase.from("org_secrets").update({ webhook_secret: randomUUID().replace(/-/g, "") }).eq("org_id", str(formData, "org_id", 60));
  back(`/${slug}/admin/integrations`, "New webhook address made. Update it in any app that was using the old one.");
}

/** Pulls guests from Luma into each event that has a Luma event id. */
export async function syncLuma(formData: FormData) {
  const { supabase } = await signedIn();
  await ownerOnly();
  const slug = str(formData, "org_slug", 60);
  const orgId = str(formData, "org_id", 60);
  const { data: secret } = await supabase.from("org_secrets").select("luma_api_key").eq("org_id", orgId).single();
  if (!secret?.luma_api_key) back(`/${slug}/admin/integrations`, "Add your Luma API key first.", "error");
  const { data: events } = await supabase.from("events").select("id,title,luma_event_id").eq("org_id", orgId).is("deleted_at", null).not("luma_event_id", "is", null);
  let total = 0;
  const failed: string[] = [];
  for (const e of events ?? []) {
    const guests = await lumaGuests(secret!.luma_api_key!, e.luma_event_id!);
    if (!guests) {
      failed.push(e.title);
      continue;
    }
    if (guests.length) {
      await supabase.from("event_registrations").upsert(
        guests.map((g) => ({
          event_id: e.id,
          name: g.name,
          email: g.email,
          status: g.status,
          checked_in: g.checkedIn,
          source: "luma",
          registered_at: g.registeredAt,
          came_from: g.cameFrom,
          area: g.area,
          answers: g.answers,
        })),
        { onConflict: "event_id,email" },
      );
    }
    total += guests.length;
  }
  revalidatePath(`/${slug}/admin/reports`);
  if (!events?.length) back(`/${slug}/admin/integrations`, "None of your events has a Luma event id yet. Add one on the event's page.", "error");
  back(`/${slug}/admin/integrations`, `Synced ${total} guests from Luma.${failed.length ? ` Couldn't reach Luma for: ${failed.join(", ")}.` : ""}`, failed.length ? "error" : "ok");
}

export async function addRegistration(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  const eventId = str(formData, "event_id", 60);
  const page = `/${slug}/admin/events/${eventId}/attendees`;
  const email = str(formData, "email", 200).toLowerCase();
  if (!email.includes("@")) back(page, "Enter an email address.", "error");
  const { error } = await supabase.from("event_registrations").upsert(
    { event_id: eventId, name: opt(formData, "name", 120), email, status: "going", source: "manual", registered_at: new Date().toISOString(), area: opt(formData, "area", 80) },
    { onConflict: "event_id,email" },
  );
  if (error) back(page, error.message, "error");
  back(page, "Added.");
}

export async function toggleCheckIn(formData: FormData) {
  const { supabase } = await signedIn();
  await supabase.from("event_registrations").update({ checked_in: formData.get("checked_in") === "true" }).eq("id", str(formData, "id", 60));
  revalidatePath(`/${str(formData, "org_slug", 60)}/admin`, "layout");
}

// ---------- Templates: copy an event to a new date ----------

export async function copyEvent(formData: FormData) {
  const { supabase } = await signedIn();
  const orgSlug = str(formData, "org_slug", 60);
  const id = str(formData, "event_id", 60);
  const date = str(formData, "starts_on", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) back(`/${orgSlug}/admin/events/${id}`, "Pick a date for the copy.", "error");
  const { data: src } = await supabase.from("events").select("*").eq("id", id).single();
  if (!src) back(`/${orgSlug}/admin`, "Couldn't find that event.", "error");
  const { id: _id, created_at: _c, ...rest } = src;
  const title = str(formData, "title", 160) || src.title;
  const base = (await slugify(`${title}-${date}`)).slice(0, 80);
  const res = await supabase.from("events").insert({ ...rest, title, slug: base, starts_on: date, published: false, deleted_at: null }).select("id").single();
  if (res.error) back(`/${orgSlug}/admin/events/${id}`, res.error.code === "23505" ? "There's already a copy on that date." : `Couldn't copy: ${res.error.message}`, "error");
  if (formData.get("copy_plan") === "on") {
    const { data: items } = await supabase.from("plan_items").select("tool,position,data").eq("event_id", id).in("tool", ["tasks", "budget", "promotion", "shopping"]);
    if (items?.length) {
      await supabase.from("plan_items").insert(
        items.map((it) => {
          const d = { ...(it.data as Record<string, unknown>) };
          if (it.tool === "tasks") Object.assign(d, { status: "Not started", due: undefined });
          if (it.tool === "promotion") Object.assign(d, { status: "Planned", date: undefined, post_url: undefined });
          if (it.tool === "shopping") Object.assign(d, { bought: false, actual: undefined });
          if (it.tool === "budget") Object.assign(d, { actual: undefined });
          return { event_id: res.data!.id, tool: it.tool, position: it.position, data: JSON.parse(JSON.stringify(d)) };
        }),
      );
    }
  }
  back(`/${orgSlug}/admin/events/${res.data!.id}`, "Copied as a draft. Check the details, then tick Published.");
}

// ---------- Chapters ----------

export async function saveChapter(formData: FormData) {
  const { supabase } = await signedIn();
  const orgSlug = str(formData, "org_slug", 60);
  const id = str(formData, "chapter_id", 60);
  const name = str(formData, "name", 80);
  if (!name) back(`/${orgSlug}/admin/chapters`, "Give the chapter a name.", "error");
  const row = { name, city: str(formData, "city", 80), slug: (await slugify(str(formData, "slug", 60) || name)) || `chapter-${Date.now()}` };
  const { error } = id
    ? await supabase.from("chapters").update(row).eq("id", id)
    : await supabase.from("chapters").insert({ ...row, org_id: str(formData, "org_id", 60) });
  if (error) back(`/${orgSlug}/admin/chapters`, error.code === "23505" ? "Another chapter uses that web address." : `Couldn't save: ${error.message}`, "error");
  revalidatePath(`/${orgSlug}`, "layout");
  back(`/${orgSlug}/admin/chapters`, id ? "Chapter saved." : `Added ${name}. Add its team under Settings and team.`);
}

export async function deleteChapter(formData: FormData) {
  const { supabase } = await signedIn();
  const orgSlug = str(formData, "org_slug", 60);
  await supabase.from("chapters").delete().eq("id", str(formData, "chapter_id", 60));
  back(`/${orgSlug}/admin/chapters`, "Chapter removed. Its events and teammates now belong to the whole organization.");
}

// ---------- Series ----------

export async function saveSeries(formData: FormData) {
  const { supabase } = await signedIn();
  const orgSlug = str(formData, "org_slug", 60);
  const id = str(formData, "series_id", 60);
  const name = str(formData, "name", 120);
  if (!name) back(`/${orgSlug}/admin/series`, "Give the series a name.", "error");
  const row = {
    name,
    description: str(formData, "description", 2000),
    chapter_id: opt(formData, "chapter_id", 60),
    slug: (await slugify(str(formData, "slug", 60) || name)) || `series-${Date.now()}`,
  };
  const { error } = id
    ? await supabase.from("series").update(row).eq("id", id)
    : await supabase.from("series").insert({ ...row, org_id: str(formData, "org_id", 60) });
  if (error) back(`/${orgSlug}/admin/series`, error.code === "23505" ? "Another series uses that web address." : `Couldn't save: ${error.message}`, "error");
  revalidatePath(`/${orgSlug}`, "layout");
  back(`/${orgSlug}/admin/series`, id ? "Series saved." : `Added ${name}. Pick it on each event that belongs to it.`);
}

export async function deleteSeries(formData: FormData) {
  const { supabase } = await signedIn();
  const orgSlug = str(formData, "org_slug", 60);
  await supabase.from("series").delete().eq("id", str(formData, "series_id", 60));
  back(`/${orgSlug}/admin/series`, "Series removed. Its events are kept.");
}

// ---------- Resource library ----------

export async function saveResource(formData: FormData) {
  const { supabase } = await signedIn();
  const orgSlug = str(formData, "org_slug", 60);
  const id = str(formData, "resource_id", 60);
  const title = str(formData, "title", 160);
  const link = url(formData, "url");
  if (!title || !link) back(`/${orgSlug}/admin/resources`, "Add a title and a link.", "error");
  const kinds = ["slides", "recording", "link", "doc", "code"];
  const kind = str(formData, "kind", 20);
  const row = {
    title,
    url: link,
    kind: kinds.includes(kind) ? kind : "link",
    topic: str(formData, "topic", 60) || "General",
    description: str(formData, "description", 600),
    event_id: opt(formData, "event_id", 60),
    series_id: opt(formData, "series_id", 60),
    published: formData.get("published") !== "off",
  };
  const { error } = id
    ? await supabase.from("resources").update(row).eq("id", id)
    : await supabase.from("resources").insert({ ...row, org_id: str(formData, "org_id", 60) });
  if (error) back(`/${orgSlug}/admin/resources`, `Couldn't save: ${error.message}`, "error");
  revalidatePath(`/${orgSlug}`, "layout");
  back(`/${orgSlug}/admin/resources`, id ? "Saved." : `Added "${title}".`);
}

export async function deleteResource(formData: FormData) {
  const { supabase } = await signedIn();
  const orgSlug = str(formData, "org_slug", 60);
  await supabase.from("resources").delete().eq("id", str(formData, "resource_id", 60));
  revalidatePath(`/${orgSlug}`, "layout");
  back(`/${orgSlug}/admin/resources`, "Removed.");
}

// ---------- Event planning ----------

const planPath = (org: string, eventId: string, tool: string) => `/${org}/admin/events/${eventId}/plan?tool=${tool}`;

function planData(formData: FormData, tool: PlanTool) {
  const data: Record<string, string | boolean> = {};
  for (const f of tool.fields) {
    const raw = formData.get(`f_${f.key}`);
    if (f.type === "check") {
      data[f.key] = raw === "on";
      continue;
    }
    let v = String(raw ?? "").trim().slice(0, f.type === "long" ? 2000 : 300);
    if (f.type === "select" && v && f.options && !f.options.includes(v)) v = "";
    if (f.type === "url" && v && !/^https?:\/\//i.test(v)) v = `https://${v}`;
    if (v) data[f.key] = v;
  }
  // Shopping: work out the estimated total from quantity and price when it's left empty.
  if (tool.key === "shopping" && !data.total && data.qty && data.price) {
    data.total = (money(data.qty) * money(data.price)).toFixed(2);
  }
  return data;
}

export async function savePlanItem(formData: FormData) {
  const { user, supabase } = await signedIn();
  const org = str(formData, "org_slug", 60);
  const eventId = str(formData, "event_id", 60);
  const tool = planTool(str(formData, "tool", 20));
  if (!tool) back(`/${org}/admin`, "Unknown planning tool.", "error");
  const id = str(formData, "item_id", 60);
  const data = planData(formData, tool);
  const row = { data, updated_by: user.id, updated_at: new Date().toISOString() };
  const { error } = id
    ? await supabase.from("plan_items").update(row).eq("id", id)
    : await supabase.from("plan_items").insert({ ...row, event_id: eventId, tool: tool.key, position: Date.now() % 2_000_000_000 });
  if (error) back(planPath(org, eventId, tool.key), `Couldn't save: ${error.message}`, "error");
  revalidatePath(`/${org}/admin/events/${eventId}/plan`);
  if (!id) back(planPath(org, eventId, tool.key), "Added.");
}

export async function deletePlanItem(formData: FormData) {
  const { supabase } = await signedIn();
  const org = str(formData, "org_slug", 60);
  const eventId = str(formData, "event_id", 60);
  await supabase.from("plan_items").delete().eq("id", str(formData, "item_id", 60));
  revalidatePath(`/${org}/admin/events/${eventId}/plan`);
}

export async function addStarterRows(formData: FormData) {
  const { user, supabase } = await signedIn();
  const org = str(formData, "org_slug", 60);
  const eventId = str(formData, "event_id", 60);
  const tool = planTool(str(formData, "tool", 20));
  if (!tool?.starter) back(`/${org}/admin`, "That tool has no starter rows.", "error");
  const base = Date.now() % 1_000_000_000;
  const { error } = await supabase
    .from("plan_items")
    .insert(tool.starter.map((data, i) => ({ event_id: eventId, tool: tool.key, position: base + i, data, updated_by: user.id })));
  if (error) back(planPath(org, eventId, tool.key), `Couldn't add them: ${error.message}`, "error");
  back(planPath(org, eventId, tool.key), `Added ${tool.starter.length} starter rows. Edit or remove any you don't need.`);
}

/** Owners and admins choose which planning tools an event uses. */
export async function setPlanningTools(formData: FormData) {
  const { user, supabase } = await signedIn();
  const org = str(formData, "org_slug", 60);
  const eventId = str(formData, "event_id", 60);
  const { data: me } = await supabase.from("org_members").select("role").eq("org_id", str(formData, "org_id", 60)).eq("user_id", user.id).maybeSingle();
  if (!me || !["owner", "admin"].includes(me.role)) back(planPath(org, eventId, "tasks"), "Only admins can change which tools this event uses.", "error");
  const tools = formData.getAll("tools").map(String).filter((t) => PLAN_TOOLS.some((p) => p.key === t));
  const { error } = await supabase.from("events").update({ planning_tools: tools }).eq("id", eventId);
  if (error) back(planPath(org, eventId, "tasks"), error.message, "error");
  back(`/${org}/admin/events/${eventId}/plan?tool=${tools[0] ?? "tasks"}`, "Planning tools updated.");
}

// ---------- Theme ----------

export async function saveTheme(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  const { data: org } = await supabase.from("organizations").select("addons").eq("id", str(formData, "org_id", 60)).single();
  const custom = (org?.addons as string[] | undefined)?.includes("custom_branding");
  const theme: Theme = {
    preset: PRESETS.some((p) => p.key === str(formData, "preset", 20)) ? str(formData, "preset", 20) : undefined,
    accent: hex(str(formData, "accent", 7)),
  };
  // Light, dark, or match each visitor's device. Light is the default.
  const mode = COLOR_MODES.find((m) => m.key === str(formData, "mode", 10))?.key;
  if (mode && mode !== "light") theme.mode = mode;
  // Every organization can show its logo in the top bar.
  const logo = url(formData, "logo");
  if (logo) theme.logo = logo;
  if (custom && str(formData, "accent", 7) === "custom") theme.accent = hex(str(formData, "accent_custom", 7));
  if (custom) {
    for (const k of ["bg", "surface", "fg", "link", "button"] as const) if (formData.get(`use_${k}`) === "on") theme[k] = hex(str(formData, k, 7));
    const font = str(formData, "font", 40);
    if (FONTS.includes(font)) theme.font = font;
    const css = String(formData.get("css") ?? "").slice(0, 8000).trim();
    if (css) theme.css = css;
  }
  const { error } = await supabase.from("organizations").update({ theme: JSON.parse(JSON.stringify(theme)) }).eq("id", str(formData, "org_id", 60));
  if (error) back(`/${slug}/admin/theme`, `Couldn't save: ${error.message}`, "error");
  revalidatePath("/", "layout");
  back(`/${slug}/admin/theme`, "Theme saved. Open your public page to see it.");
}

// ---------- Announcements for one event ----------

export async function saveEventAnnouncement(formData: FormData) {
  const { user, supabase } = await signedIn();
  const org = str(formData, "org_slug", 60);
  const eventId = str(formData, "event_id", 60);
  const page = `/${org}/admin/events/${eventId}/announcements`;
  const id = str(formData, "id", 60);
  const title = str(formData, "title", 140);
  if (!title) back(page, "Add a title for the announcement.", "error");
  let publishAt = new Date().toISOString();
  if (formData.get("when") === "later") {
    const local = str(formData, "publish_at", 20);
    if (!local) back(page, "Pick a date and time, or choose Show now.", "error");
    publishAt = laLocalToIso(local);
  }
  const row = { title, body: String(formData.get("body") ?? "").trim().slice(0, 2000), event_slug: eventId, publish_at: publishAt };
  const { error } = id
    ? await supabase.from("announcements").update(row).eq("id", id)
    : await supabase.from("announcements").insert({ ...row, created_by: user.id, active: true });
  if (error) back(page, `Couldn't save: ${error.message}`, "error");
  revalidatePath("/hub", "layout");
  // A new announcement shown now goes out as a push notification to the event's attendees and team.
  // Scheduled ones show in the hub at their time, without a push.
  let pushed = "";
  if (!id && formData.get("when") !== "later" && formData.get("notify") !== "off" && pushEnabled()) {
    const { data: targets } = await supabase.rpc("event_push_targets", { event_key: eventId });
    const subs = (targets ?? []) as Sub[];
    if (subs.length) {
      // Show the community's logo on the notification where the phone allows it (Android, computers).
      const { data: o } = await supabase.from("organizations").select("theme").eq("slug", org).maybeSingle();
      const icon = (o?.theme as { logo?: string } | null)?.logo || undefined;
      const results = await sendPush(supabase, subs, { title, body: row.body.slice(0, 180), url: `/hub/events/${eventId}`, tag: `ann-${eventId}`, icon });
      const sent = results.filter((r) => r.status === "sent").length;
      pushed = sent ? ` Sent as a notification to ${sent} ${sent === 1 ? "device" : "devices"}.` : "";
    }
  }
  back(page, (id ? "Announcement updated." : "Announcement posted.") + pushed);
}

export async function setEventAnnouncementState(formData: FormData) {
  const { supabase } = await signedIn();
  const op = str(formData, "op", 20);
  const patch = op === "archive" ? { archived: true } : { active: op === "activate" };
  await supabase.from("announcements").update(patch).eq("id", str(formData, "id", 60));
  revalidatePath("/hub", "layout");
  revalidatePath(`/${str(formData, "org_slug", 60)}/admin/events/${str(formData, "event_id", 60)}/announcements`);
}

// ---------- Sign-up questions (FaithTech LA's admin) ----------

export async function saveSignupQuestions(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  const path = `/${slug}/admin/signup`;
  // The whole form, built like a Google Form, arrives as one JSON field from the builder.
  let raw: { regions?: string[]; sources?: string[]; work?: string[]; builtin?: unknown; custom?: unknown } = {};
  try {
    raw = JSON.parse(String(formData.get("questions_json") ?? "{}"));
  } catch {
    back(path, "Couldn't read the questions. Please try again.", "error");
  }
  const list = (v?: string[]) => parseChoices((Array.isArray(v) ? v : []).map(String).join("\n"));
  const regions = list(raw.regions);
  const sources = list(raw.sources);
  const work = list(raw.work);
  if (!regions.length || !sources.length || !work.length) back(path, "Each built-in question needs at least one choice.", "error");
  const custom = cleanCustom(raw.custom);
  const builtin = cleanBuiltin(raw.builtin);
  // Row-level security only lets this organization's admins save it.
  const { data, error } = await supabase.from("organizations").update({ signup_questions: { regions, sources, work, builtin, custom } }).eq("id", str(formData, "org_id", 60)).select("id");
  if (error) back(path, `Couldn't save: ${error.message}`, "error");
  if (!data?.length) back(path, "Only admins can change these.", "error");
  revalidatePath("/", "layout");
  back(path, "Questions saved.");
}

/** The Admin checkbox on the Members page: ticked makes someone an admin, unticked a member. */
export async function toggleOrgAdmin(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  const makeAdmin = formData.get("is_admin") === "on";
  const { error } = await supabase.rpc("set_org_role", {
    o: str(formData, "org_id", 60),
    target: str(formData, "user_id", 60),
    new_role: makeAdmin ? "admin" : "member",
  });
  if (error) back(`/${slug}/admin/community`, error.message, "error");
  revalidatePath(`/${slug}/admin`, "layout");
  back(`/${slug}/admin/community`, makeAdmin ? "They're now an admin." : "They're now a member.");
}

/** A community leader's title (like "City Director") on the Members page. Blank removes it. */
export async function setMemberTitle(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  // A new title typed under the list wins over the list.
  const picked = str(formData, "title", 60);
  const title = str(formData, "new_title", 60) || (picked === "__add__" ? "" : picked) || null;
  if (picked === "__add__" && !title) back(`/${slug}/admin/leads`, "Type the new title, then press Add.", "error");
  // Row-level security lets only this organization's admins change team rows.
  const { data, error } = await supabase
    .from("org_members")
    .update({ title })
    .eq("org_id", str(formData, "org_id", 60))
    .eq("user_id", str(formData, "user_id", 60))
    .select("user_id");
  if (error) back(`/${slug}/admin/leads`, `Couldn't save: ${error.message}`, "error");
  if (!data?.length) back(`/${slug}/admin/leads`, "Only admins can change titles.", "error");
  const typed = str(formData, "new_title", 60);
  if (typed) {
    const list = await currentTitles(supabase, str(formData, "org_id", 60));
    if (list && !list.includes(typed)) await saveTitles(supabase, str(formData, "org_id", 60), [...list, typed]);
  }
  back(`/${slug}/admin/leads`, title ? `Title saved: ${title}.` : "Title removed.");
}

// ---------- Lead titles (the dropdown choices on the Leads page) ----------

type Supa = Awaited<ReturnType<typeof createClient>>;
const LEADS_SQL = "Run supabase/updates/2026-12-lead-titles.sql in the Supabase SQL Editor to edit the title list.";

/** The organization's title list as it stands, including titles still in use. Null if the column is missing. */
async function currentTitles(supabase: Supa, orgId: string): Promise<string[] | null> {
  const { data, error } = await supabase.from("organizations").select("lead_titles").eq("id", orgId).maybeSingle();
  if (error) return null;
  const { data: used } = await supabase.from("org_members").select("title").eq("org_id", orgId).not("title", "is", null);
  return titleList((data as { lead_titles?: string[] | null } | null)?.lead_titles, (used ?? []).map((r) => r.title as string));
}

async function saveTitles(supabase: Supa, orgId: string, list: string[]) {
  const { data, error } = await supabase.from("organizations").update({ lead_titles: [...new Set(list)].slice(0, 60) }).eq("id", orgId).select("id");
  if (error) return error.message;
  return data?.length ? null : "Only admins can change titles.";
}

/** Edit a title in the list. Every lead who has it gets the new name. */
export async function renameMemberTitle(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  const orgId = str(formData, "org_id", 60);
  const page = `/${slug}/admin/leads`;
  const from = str(formData, "old_title", 60);
  const to = str(formData, "new_title", 60);
  if (!from) back(page, "Pick a title to edit.", "error");
  if (!to) back(page, "Type the new name, or press Delete to remove the title.", "error");
  if (to === from) back(page, "No change.");
  const list = await currentTitles(supabase, orgId);
  if (!list) back(page, LEADS_SQL, "error");
  const err = await saveTitles(supabase, orgId, list!.map((t) => (t === from ? to : t)));
  if (err) back(page, `Couldn't save: ${err}`, "error");
  // Row-level security lets only this organization's admins change team rows.
  const { data } = await supabase.from("org_members").update({ title: to }).eq("org_id", orgId).eq("title", from).select("user_id");
  const n = data?.length ?? 0;
  back(page, n ? `Renamed "${from}" to "${to}" for ${n} ${n === 1 ? "lead" : "leads"}.` : `Renamed "${from}" to "${to}".`);
}

/** Remove a title from the list. Leads who had it are left without a title. */
export async function deleteMemberTitle(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  const orgId = str(formData, "org_id", 60);
  const page = `/${slug}/admin/leads`;
  const title = str(formData, "old_title", 60);
  const list = await currentTitles(supabase, orgId);
  if (!list) back(page, LEADS_SQL, "error");
  const err = await saveTitles(supabase, orgId, list!.filter((t) => t !== title));
  if (err) back(page, `Couldn't delete: ${err}`, "error");
  const { data } = await supabase.from("org_members").update({ title: null }).eq("org_id", orgId).eq("title", title).select("user_id");
  const n = data?.length ?? 0;
  back(page, n ? `Deleted "${title}" and took it off ${n} ${n === 1 ? "lead" : "leads"}.` : `Deleted "${title}".`);
}

/** Add a title to the dropdown list. */
export async function addMemberTitle(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  const orgId = str(formData, "org_id", 60);
  const page = `/${slug}/admin/leads`;
  const title = str(formData, "new_title", 60);
  if (!title) back(page, "Type the title to add.", "error");
  const list = await currentTitles(supabase, orgId);
  if (!list) back(page, LEADS_SQL, "error");
  if (list!.includes(title)) back(page, `"${title}" is already on the list.`);
  const err = await saveTitles(supabase, orgId, [...list!, title]);
  if (err) back(page, `Couldn't add: ${err}`, "error");
  back(page, `Added "${title}".`);
}

/** The Admin and Organizer checkboxes on the Members page. Both, either or neither. */
export async function setMemberRoles(formData: FormData) {
  const { supabase, user } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  // You can change your own Lead box, never your own Admin box: it keeps whatever it was.
  const self = str(formData, "user_id", 60) === user.id;
  const { data: mine } = self
    ? await supabase.from("org_members").select("role").eq("org_id", str(formData, "org_id", 60)).eq("user_id", user.id).maybeSingle()
    : { data: null };
  // Ticking Lead: with a leaders' email domain set, their email must be at it.
  if (formData.get("is_organizer") === "on") {
    const { data: people } = await supabase.rpc("org_people", { o: str(formData, "org_id", 60) });
    const target = ((people ?? []) as { user_id: string; email: string | null; organizer?: boolean | null }[]).find((x) => x.user_id === str(formData, "user_id", 60));
    // Someone already a lead keeps their box; only newly ticked leads are checked.
    if (target && !target.organizer) {
      const problem = await leadDomainProblem(supabase, str(formData, "org_id", 60), target.email);
      if (problem) back(`/${slug}/admin/community`, problem, "error");
    }
  }
  const { error } = await supabase.rpc("set_org_roles", {
    o: str(formData, "org_id", 60),
    target: str(formData, "user_id", 60),
    make_admin: self ? ["admin", "owner"].includes(mine?.role ?? "") : formData.get("is_admin") === "on",
    make_organizer: formData.get("is_organizer") === "on",
  });
  if (error) back(`/${slug}/admin/community`, error.message, "error");
  // The older database function quietly skipped the organization's creator ("owner"). Say so instead of "Roles updated."
  const { data: after } = await supabase.from("org_members").select("role")
    .eq("org_id", str(formData, "org_id", 60)).eq("user_id", str(formData, "user_id", 60)).maybeSingle();
  if (after?.role === "owner") {
    back(`/${slug}/admin/community`, "Not saved: this person created the organization, and the database still locks their Admin and Lead boxes. Run supabase/updates/2026-12-owner-is-admin.sql in the Supabase SQL Editor, then try again.", "error");
  }
  // Titles belong to leads: someone who is no longer a lead loses their title.
  if (formData.get("is_organizer") !== "on") {
    await supabase.from("org_members").update({ title: null })
      .eq("org_id", str(formData, "org_id", 60)).eq("user_id", str(formData, "user_id", 60));
  }
  revalidatePath(`/${slug}/admin`, "layout");
  back(`/${slug}/admin/community`, "Roles updated.");
}

/** Add someone to the team by email, ticking Admin, Organizer or both. */
export async function addTeamMember(formData: FormData) {
  const { supabase } = await signedIn();
  const slug = str(formData, "org_slug", 60);
  if (formData.get("is_organizer") === "on") {
    const problem = await leadDomainProblem(supabase, str(formData, "org_id", 60), str(formData, "email", 200));
    if (problem) back(`/${slug}/admin/community`, problem, "error");
  }
  const { data, error } = await supabase.rpc("add_team_member", {
    o: str(formData, "org_id", 60),
    member_email: str(formData, "email", 200),
    make_admin: formData.get("is_admin") === "on",
    make_organizer: formData.get("is_organizer") === "on",
  });
  if (error) back(`/${slug}/admin/community`, error.message, "error");
  if (data === "not_found") back(`/${slug}/admin/community`, "No account with that email yet. Ask them to sign in to the portal once, then try again.", "error");
  back(`/${slug}/admin/community`, "Teammate added.");
}

// ---------- Site admins: delete a user ----------

/** Deletes a user's account for good. The database checks that you are a site admin. */
export async function deleteUserAccount(formData: FormData) {
  const { supabase } = await signedIn();
  const q = str(formData, "q", 100);
  const page = `/ch-admin/users${q ? `?q=${encodeURIComponent(q)}` : ""}`;
  if (!(await isSiteAdmin())) back("/manage", "Only site admins can delete users.", "error");
  if (formData.get("confirm") !== "yes") back(page, "Tick the box to confirm.", "error");
  const { error } = await supabase.rpc("delete_user_account", { target: str(formData, "user_id", 60) });
  if (error) back(page, error.message.includes("Could not find") ? "This needs a database update. Run supabase/updates/2026-12-leaders-and-users.sql in the Supabase SQL Editor." : error.message, "error");
  back(page, "Account deleted.");
}

/** The site admin sets a password on their account, so they can sign in without Google. */
export async function setAdminPassword(formData: FormData) {
  const { supabase } = await signedIn();
  const page = "/ch-admin/account";
  if (!(await isSiteAdmin())) back("/hub", "Only site admins can use this page.", "error");
  const password = String(formData.get("password") ?? "");
  if (password.length < 12) back(page, "Use at least 12 characters.", "error");
  if (password !== String(formData.get("password2") ?? "")) back(page, "The two passwords don't match.", "error");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) back(page, error.message, "error");
  back(page, "Password saved. You can now sign in with your email and this password.");
}

/** Deletes a community for good, with everything in it. Site admins only; people's accounts stay. */
export async function deleteCommunity(formData: FormData) {
  const { supabase } = await signedIn();
  if (!(await isSiteAdmin())) back("/hub", "Only site admins can delete a community.", "error");
  const id = str(formData, "org_id", 60);
  const typed = str(formData, "confirm_name", 120);
  const { data: org } = await supabase.from("organizations").select("name").eq("id", id).maybeSingle();
  if (!org) back("/ch-admin", "That community wasn't found.", "error");
  if (typed.trim().toLowerCase() !== String(org.name).trim().toLowerCase()) back("/ch-admin", `Type the community's name exactly ("${org.name}") to delete it.`, "error");
  const { error } = await supabase.rpc("delete_community", { o: id });
  if (error) back("/ch-admin", error.message.includes("Could not find") ? "This needs a database update. Run supabase/updates/2026-12-platform-admin.sql in the Supabase SQL Editor." : error.message, "error");
  revalidatePath("/ch-admin");
  back("/ch-admin", `${org.name} was deleted.`);
}

/** Makes someone a community's admin by email: for a community with no admin left. Site admins only. */
export async function setCommunityAdmin(formData: FormData) {
  const { supabase } = await signedIn();
  if (!(await isSiteAdmin())) back("/hub", "Only site admins can do this.", "error");
  const email = str(formData, "email", 200);
  const { data, error } = await supabase.rpc("site_set_community_admin", { o: str(formData, "org_id", 60), admin_email: email });
  if (error) back("/ch-admin", error.message, "error");
  if (data === "not_found") back("/ch-admin", `No account with ${email} yet. Ask them to sign in to the site once, then try again.`, "error");
  revalidatePath("/ch-admin");
  back("/ch-admin", `${email} is now an admin of that community.`);
}
