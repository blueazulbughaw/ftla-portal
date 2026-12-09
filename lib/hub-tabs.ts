import type { FeatureKey } from "./features";

/** The Event Experience tabs. A tab with a `feature` only shows when the event type has it on. */
export const EXPERIENCE_TABS: { slug: string; label: string; icon: "ticket" | "pin" | "food" | "gift" | "calendar" | "users" | "laptop" | "message"; feature?: FeatureKey }[] = [
  { slug: "registration", label: "Registration", icon: "ticket", feature: "registration" },
  { slug: "getting-here", label: "Getting here", icon: "pin", feature: "location" },
  { slug: "speakers", label: "Speakers", icon: "users", feature: "speakers" },
  { slug: "hackathon", label: "Hackathon", icon: "laptop", feature: "hackathon" },
  { slug: "food", label: "Food & drinks", icon: "food", feature: "food" },
  { slug: "perks", label: "Perks", icon: "gift", feature: "perks" },
  { slug: "on-the-day", label: "Know before you go", icon: "calendar", feature: "on_the_day" },
  { slug: "activities", label: "Activities", icon: "message", feature: "activity_forms" },
];

/**
 * The tabs on an event's page in the hub (/hub/events/[key]/...). A tab shows when the event
 * has any of its features switched on. Overview and Participants always show.
 */
export type EventTab = { slug: string; label: string; features?: FeatureKey[]; sections: string[] };
export const EVENT_TABS: EventTab[] = [
  { slug: "", label: "Overview", sections: ["registration", "activities"] },
  { slug: "agenda", label: "Agenda", features: ["agenda", "speakers"], sections: ["speakers"] },
  { slug: "getting-here", label: "Getting Here", features: ["location", "parking"], sections: ["getting-here"] },
  { slug: "food", label: "Food & Drinks", features: ["food"], sections: ["food"] },
  { slug: "on-the-day", label: "Know Before You Go", features: ["on_the_day", "hackathon", "perks"], sections: ["on-the-day", "hackathon", "perks"] },
  { slug: "participants", label: "Participants", sections: [] },
];

export const eventTabsFor = (features: FeatureKey[]) => EVENT_TABS.filter((t) => !t.features || t.features.some((f) => features.includes(f)));

/** Older hub links (/hub/experience/food, /hub/agenda) as links inside one event's page. */
export function eventLink(key: string, href: string): string {
  const base = `/hub/events/${key}`;
  const map: Record<string, string> = {
    "/hub": base,
    "/hub/agenda": `${base}/agenda`,
    "/hub/schedule": `${base}/agenda?mine=1`,
    "/hub/experience/getting-here": `${base}/getting-here`,
    "/hub/experience/food": `${base}/food`,
    "/hub/experience/on-the-day": `${base}/on-the-day`,
    "/hub/experience/hackathon": `${base}/on-the-day`,
    "/hub/experience/perks": `${base}/on-the-day`,
    "/hub/experience/speakers": `${base}/agenda`,
    "/hub/experience/registration": base,
    "/hub/experience/activities": base,
  };
  return map[href] ?? href;
}
