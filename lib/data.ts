// ============================================================
// One place that loads organizations and events.
// Events come from the Supabase database. Until FaithTech LA's events have been
// imported there, the built-in ones in lib/events.ts are shown instead.
// ============================================================

import { createClient, supabaseConfigured } from "./supabase/server";
import { EVENTS, type PortalEvent, type Artifact } from "./events";
import {
  DEFAULT_FAQS,
  DEFAULT_GUIDES,
  FTLA_COMMUNITIES,
  hubFor,
  type HubInfo,
  type Session,
  type Speaker,
  type Hackathon,
} from "./hub";
import { ALL_FEATURES, DEFAULT_FEATURES, DEFAULT_PUBLIC, type FeatureKey } from "./features";
import type { Theme } from "./themes";

export const HOME_ORG_SLUG = "ftla";

export type DonationLink = { label: string; url: string };

export type Org = {
  id: string;
  slug: string;
  name: string;
  about: string;
  website: string | null;
  contact_email: string | null;
  is_nonprofit: boolean;
  donation_links: DonationLink[];
  plan: string;
  addons: string[];
  theme?: Theme | null;
  /** True once the built-in events from lib/events.ts have been copied into the database. */
  builtins_imported?: boolean;
  /** The homepage's sections, in order. Empty means the starter layout in lib/home.ts. */
  home_sections?: import("./home").Section[] | null;
};

/** What a database event keeps in its `details` column. Each feature reads its own part. */
export type EventDetails = {
  /** Postponed or cancelled, set in the event's Details card. Empty means it happens as planned. */
  status?: "postponed" | "cancelled";
  statusNote?: string;
  transit?: string;
  carpool?: string;
  rideshare?: string;
  parking?: { name: string; price?: string; body: string }[];
  registration?: { body?: string; steps?: string[] };
  sessions?: Session[];
  sessionKinds?: string[];
  speakers?: Speaker[];
  wifi?: { network?: string; password?: string; note?: string };
  survey?: { url: string; label?: string; note?: string };
  food?: { included?: string; meals: { time: string; title: string; body: string }[] };
  perks?: HubInfo["perks"];
  hackathon?: Hackathon;
  onTheDay?: HubInfo["onTheDay"];
  /** Sections the organizers ticked to also show on the public event page. */
  publicSections?: FeatureKey[];
  /** The order of the public event page's sections (see lib/event-sections.ts). Empty means the usual order. */
  sectionOrder?: string[];
  /** Slides, recordings and links shown on the event page. adminOnly ones only show to the team. */
  artifacts?: Artifact[];
  /** Activity forms: sign-up links like a potluck list or gift exchange. */
  activities?: { title: string; url: string; note?: string }[];
  /** People on the team hosting the event, picked from the organization's admins and organizers. */
  hosts?: { id: string; name: string }[];
  /** Other organizations bringing the event, shown after the event's own organization. */
  partners?: { name: string; url?: string }[];
  /** Whether the event page shows a map of the address. Unset means yes. */
  showMap?: boolean;
  /** The after-event survey, answered on the event's /survey page. */
  surveyQuestions?: import("./details-format").SurveyQuestion[];
  /** The richer event page: quick links, parking maps, tracks, judging, slides and more. */
  page?: import("./event-page").EventPage;
};

export type EventRow = {
  id: string;
  org_id: string;
  type_id: string | null;
  slug: string;
  title: string;
  starts_on: string;
  time_text: string;
  place: string;
  address: string | null;
  summary: string;
  description: string | null;
  price: string | null;
  register_url: string | null;
  register_label: string | null;
  luma_event_id: string | null;
  chapter_id?: string | null;
  series_id?: string | null;
  published: boolean;
  /** Set when the event was moved to Recently deleted. It can be restored until it is deleted forever. */
  deleted_at?: string | null;
  /** Whether people can sign in and add this event to their hub. Off means a public landing page only. */
  hub_enabled?: boolean;
  details: EventDetails;
  organizations?: Org;
  event_types?: { id: string; name: string; features: FeatureKey[] } | null;
  /** The sections this event switched on. Null means it uses its event type's. */
  features?: FeatureKey[] | null;
};

/** An event with everything the pages need, whether it came from the database or lib/events.ts. */
export type FullEvent = {
  /** Stable id: the database id, or the slug for built-in events. Saved schedules use it. */
  key: string;
  fromDb: boolean;
  org: { slug: string; name: string; id?: string; addons: string[]; is_nonprofit: boolean; donation_links: DonationLink[]; theme?: Theme | null };
  typeName: string;
  features: FeatureKey[];
  /** Whether this event gets the signed-in participant hub (a paid add-on). */
  hubEnabled: boolean;
  published: boolean;
  event: PortalEvent;
  hub: HubInfo;
  /** Names of the team members hosting it. */
  hosts?: string[];
  /** Other organizations bringing it, after the event's own. */
  partners?: { name: string; url?: string }[];
  orgWebsite?: string;
  /** The after-event survey's questions (built in the admin), and where to take it. */
  surveyQuestions?: import("./details-format").SurveyQuestion[];
  surveyHref?: string;
  /** Show a map of the address on the event page. */
  showMap?: boolean;
  /** The richer event page parts. */
  page?: import("./event-page").EventPage;
  /** Sections that also show on the public event page. */
  publicSections?: FeatureKey[];
  /** The order of the public event page's sections (see lib/event-sections.ts). Empty means the usual order. */
  sectionOrder?: string[];
};

const slugWord = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event";

function builtIn(e: PortalEvent): FullEvent {
  return {
    key: e.slug,
    fromDb: false,
    org: { slug: HOME_ORG_SLUG, name: "FaithTech LA", addons: ["participant_hub", "integrations", "reporting"], is_nonprofit: true, donation_links: [{ label: "Give to FaithTech", url: "https://www.faithtech.com/donate" }] },
    typeName: e.label,
    features: ALL_FEATURES,
    hubEnabled: true,
    published: true,
    event: e,
    hub: hubFor(e),
  };
}

export function fromRow(r: EventRow): FullEvent {
  const org = r.organizations!;
  // Location (date, time, place) is always on; the rest are switched per event.
  const d = r.details ?? {};
  const features = [...new Set(["location", ...((r.features ?? r.event_types?.features ?? DEFAULT_FEATURES) as FeatureKey[])])] as FeatureKey[];
  const typeName = r.event_types?.name ?? "Event";
  const has = (f: FeatureKey) => features.includes(f);
  // A survey built in the admin is answered on the event's own survey page; otherwise an outside link.
  const survey = d.surveyQuestions?.length
    ? { url: `/${org.slug}/events/${r.slug}/survey`, label: d.survey?.label || "Take the after-event survey", note: d.survey?.note || "Takes two minutes." }
    : d.survey;
  const event: PortalEvent = {
    slug: r.slug,
    title: r.title,
    date: r.starts_on,
    time: r.time_text,
    status: d.status,
    statusNote: d.statusNote,
    category: slugWord(typeName),
    label: typeName,
    price: r.price ?? undefined,
    place: r.place,
    address: r.address ?? undefined,
    summary: r.summary,
    description: r.description ?? undefined,
    organizer: org.name,
    registerUrl: r.register_url ?? undefined,
    registerLabel: r.register_label ?? undefined,
    lumaEventId: r.luma_event_id ?? undefined,
    artifacts: d.artifacts,
    agenda: has("agenda") ? (d.sessions ?? []).map((s) => ({ time: s.start, title: s.title, note: s.speaker })) : undefined,
  };

  const checklist: HubInfo["checklist"] = [];
  if (has("registration") && r.register_url)
    checklist.push({ id: "ticket", title: "Get your ticket", body: `Register for ${r.title}.`, icon: "ticket", cta: r.register_label || "Register", href: r.register_url, external: true });
  if (has("food")) checklist.push({ id: "meals", title: "Save meal preferences", body: "Add dietary preferences or food allergies to your profile.", icon: "food", cta: "Add preferences", href: "/hub/experience/food" });
  if (has("agenda")) checklist.push({ id: "schedule", title: "Build your schedule", body: "Save the sessions you want to attend.", icon: "calendar", cta: "Browse agenda", href: "/hub/agenda" });
  if (has("location")) checklist.push({ id: "arrival", title: "Plan your arrival", body: "Check the venue address and open directions.", icon: "car", cta: "Getting here", href: "/hub/experience/getting-here" });
  if (has("hackathon")) checklist.push({ id: "team", title: "Find a team", body: "Read the tracks and think about who to build with.", icon: "users", cta: "Hackathon", href: "/hub/experience/hackathon" });
  if (has("activity_forms"))
    for (const [i, a] of (d.activities ?? []).entries())
      checklist.push({ id: `activity-${i}`, title: a.title, body: a.note || "Fill in this quick form.", icon: "message", cta: "Open form", href: a.url, external: true });
  if (survey?.url) checklist.push({ id: "survey", title: survey.label || "Share your feedback", body: survey.note || "A short survey about the event.", icon: "message", cta: "Open survey", href: survey.url, external: !survey.url.startsWith("/") });
  if (has("connect_cards"))
    checklist.push({ id: "profile", title: "Set up your connect card", body: "Choose what to share when you meet people.", icon: "user", cta: "My profile", href: "/hub/profile" });

  const hub: HubInfo = {
    checklist,
    sessions: has("agenda") ? d.sessions ?? [] : [],
    registration: { body: d.registration?.body || (r.register_url ? `Register for ${r.title} using the link below.` : "No registration needed. Just come."), steps: d.registration?.steps },
    gettingHere: { transit: d.transit, carpool: d.carpool, rideshare: d.rideshare, parking: has("parking") ? d.parking : undefined },
    food: has("food") ? d.food ?? { meals: [] } : { meals: [] },
    perks: has("perks") ? d.perks ?? [] : [],
    onTheDay: has("on_the_day")
      ? [
          ...(d.wifi?.network ? [{ title: "Wi-Fi", body: [`Network: ${d.wifi.network}`, d.wifi.password ? `Password: ${d.wifi.password}` : "", d.wifi.note ?? ""].filter(Boolean).join(" · "), icon: "wifi" as const, public: false }] : []),
          ...(d.onTheDay ?? []),
          ...(survey?.url ? [{ title: survey.label || "Feedback survey", body: survey.note || "Tell us how it went. It helps us plan the next one.", icon: "message" as const, items: [survey.url] }] : []),
        ]
      : [],
    sessionKinds: d.sessionKinds,
    wifi: d.wifi,
    survey,
    communities: org.slug === HOME_ORG_SLUG ? FTLA_COMMUNITIES : org.website ? [{ kind: "Organization", name: org.name, body: org.about || "Visit our website.", url: org.website }] : [],
    guides: DEFAULT_GUIDES,
    faqs: DEFAULT_FAQS,
    speakers: has("speakers") ? d.speakers ?? [] : undefined,
    hackathon: has("hackathon") ? hubHackathon(d) : undefined,
    activities: has("activity_forms") ? d.activities ?? [] : [],
  };

  return {
    key: r.id,
    fromDb: true,
    org: { slug: org.slug, name: org.name, id: org.id, addons: org.addons, is_nonprofit: org.is_nonprofit, donation_links: org.donation_links ?? [], theme: org.theme },
    typeName,
    features,
    hubEnabled: org.addons.includes("participant_hub") && r.hub_enabled !== false,
    published: r.published,
    event,
    hub,
    hosts: (d.hosts ?? []).map((x) => x.name),
    partners: d.partners ?? [],
    surveyQuestions: d.surveyQuestions ?? [],
    surveyHref: survey?.url,
    showMap: d.showMap !== false,
    page: d.page,
    publicSections: d.publicSections,
    sectionOrder: d.sectionOrder,
    orgWebsite: org.website ?? undefined,
  };
}

const EVENT_SELECT = "*, organizations(*), event_types(id,name,features)";

/** Events from the database you are allowed to see. Returns null when the tables aren't set up. */
async function dbEvents(filter?: { orgSlug?: string }): Promise<FullEvent[] | null> {
  if (!supabaseConfigured()) return null;
  const supabase = await createClient();
  // Events in Recently deleted never show outside the admin.
  let q = supabase.from("events").select(EVENT_SELECT).is("deleted_at", null).order("starts_on", { ascending: true });
  if (filter?.orgSlug) {
    const { data: org } = await supabase.from("organizations").select("id").eq("slug", filter.orgSlug).maybeSingle();
    if (!org) return [];
    q = q.eq("org_id", org.id);
  }
  const { data, error } = await q;
  if (error) return null;
  return (data as EventRow[]).map(fromRow);
}

/**
 * Every event to show. Database events first; FaithTech LA's built-in events fill in
 * until they've been imported (see "Import starter events" on the manage page).
 */
export async function allEvents(opts: { includeDrafts?: boolean; orgSlug?: string } = {}): Promise<FullEvent[]> {
  const db = (await dbEvents({ orgSlug: opts.orgSlug })) ?? [];
  const wantHome = !opts.orgSlug || opts.orgSlug === HOME_ORG_SLUG;
  // Once FaithTech LA's built-in events are copied into the database they are ordinary events,
  // so the copies in lib/events.ts stop showing (and deleting one really removes it).
  const builtins = wantHome && !(await builtinsImported()) ? EVENTS.map(builtIn) : [];
  return [...db.filter((e) => opts.includeDrafts || e.published), ...builtins];
}

/** Whether FaithTech LA's built-in events have been copied into the database. */
async function builtinsImported(): Promise<boolean> {
  if (!supabaseConfigured()) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.from("organizations").select("builtins_imported").eq("slug", HOME_ORG_SLUG).maybeSingle();
  if (error || !data) return false;
  return Boolean((data as { builtins_imported?: boolean }).builtins_imported);
}

export async function findEvent(key: string): Promise<FullEvent | undefined> {
  const list = await allEvents({ includeDrafts: true });
  return list.find((e) => e.key === key) ?? list.find((e) => e.event.slug === key);
}

export async function findEventBySlugs(orgSlug: string, slug: string): Promise<FullEvent | undefined> {
  return (await allEvents({ orgSlug, includeDrafts: true })).find((e) => e.event.slug === slug);
}

export async function getOrg(slug: string): Promise<Org | null> {
  if (!supabaseConfigured()) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("organizations").select("*").eq("slug", slug).maybeSingle();
  return (data as Org) ?? null;
}

/** Organizations you are on the team of. */
export async function myOrgs(): Promise<(Org & { my_role: string })[]> {
  if (!supabaseConfigured()) return [];
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  const { data } = await supabase.from("org_members").select("role, organizations(*)").eq("user_id", auth.user.id).neq("role", "member");
  return ((data ?? []) as unknown as { role: string; organizations: Org }[])
    .filter((m) => m.organizations)
    .map((m) => ({ ...m.organizations, my_role: m.role }));
}

export const todayLA = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
/** Whether a section is on for the event and ticked to also show on its public page. */
export const showsPublicly = (e: FullEvent, f: FeatureKey) => e.features.includes(f) && (e.publicSections ?? DEFAULT_PUBLIC).includes(f);

export const isPastEvent = (e: FullEvent) => e.event.date < todayLA();
export const upcoming = (list: FullEvent[]) => list.filter((e) => !isPastEvent(e)).sort((a, b) => a.event.date.localeCompare(b.event.date));
export const past = (list: FullEvent[]) => list.filter(isPastEvent).sort((a, b) => b.event.date.localeCompare(a.event.date));

/** The public page for an event. */
export const eventHref = (e: FullEvent) => `/${e.org.slug}/events/${e.event.slug}`;

/** An organization's public page. */
export const orgHref = (slug: string) => `/${slug}`;

export type Resource = { id: string; title: string; url: string; kind: string; topic: string; description: string; event_id: string | null; series_id: string | null };

/** An organization's public resource library: slides, recordings and links. */
export async function orgResources(orgId: string): Promise<Resource[]> {
  if (!supabaseConfigured()) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("resources").select("id,title,url,kind,topic,description,event_id,series_id").eq("org_id", orgId).eq("published", true).order("topic").order("created_at", { ascending: false });
  return (data ?? []) as Resource[];
}

/** The hub's hackathon card. Rules and judging are typed once, on the event page lists; old short lists still show. */
function hubHackathon(d: EventDetails): NonNullable<EventDetails["hackathon"]> {
  const h = d.hackathon ?? { tracks: [] };
  const rules = h.rules?.length ? h.rules : (d.page?.rules ?? []).map((r) => r.name);
  const judging = h.judging?.length ? h.judging : (d.page?.judging?.criteria ?? []).map((c) => (c.question ? `${c.name}: ${c.question}` : c.name));
  return { ...h, rules, judging };
}
