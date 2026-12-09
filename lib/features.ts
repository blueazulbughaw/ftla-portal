// ============================================================
// The building blocks an event type can switch on, and the paid add-ons.
// To add a new feature: add it to FEATURES, then show it in the hub and event pages.
// ============================================================

export type FeatureKey =
  | "location"
  | "parking"
  | "registration"
  | "agenda"
  | "speakers"
  | "food"
  | "hackathon"
  | "perks"
  | "on_the_day"
  | "announcements"
  | "activity_forms"
  | "connect_cards";

export const FEATURES: { key: FeatureKey; label: string; help: string }[] = [
  { key: "location", label: "Location", help: "Venue, address, map, transit and rideshare tips." },
  { key: "parking", label: "How to park", help: "Parking lots, prices and street parking." },
  { key: "registration", label: "Registration", help: "Ticket link and check-in steps." },
  { key: "agenda", label: "Agenda", help: "Sessions people can save to My Schedule." },
  { key: "speakers", label: "Speakers", help: "Speaker names, titles and short bios." },
  { key: "food", label: "Food & drinks", help: "Meals, plus attendees' dietary preferences." },
  { key: "hackathon", label: "Hackathon", help: "Tracks, team size, rules, judging and submissions." },
  { key: "perks", label: "Perks", help: "Credits, swag and giveaways." },
  { key: "on_the_day", label: "Know before you go", help: "Parking tips, what to wear or bring, costs, Wi-Fi and what the day looks like." },
  { key: "announcements", label: "Announcements", help: "Updates you post that show at the top of the attendee hub." },
  { key: "activity_forms", label: "Activity forms", help: "Links to sign-up forms, like a potluck dish list or gift exchange." },
  { key: "connect_cards", label: "Connect cards", help: "Attendees share a QR contact card and save the people they meet." },
];

export const ALL_FEATURES = FEATURES.map((f) => f.key);

/** Sections that can also show on the public event page (the rest only live in the attendee hub). */
export const PUBLIC_SECTIONS: FeatureKey[] = ["registration", "parking", "agenda", "speakers", "food", "hackathon", "perks", "on_the_day", "activity_forms"];

/** Which of those show publicly until an organizer changes it: what the event page always showed. */
export const DEFAULT_PUBLIC: FeatureKey[] = ["agenda", "hackathon", "on_the_day"];

/** Sections an event starts with when its type doesn't say. */
export const DEFAULT_FEATURES: FeatureKey[] = ["location", "registration", "announcements", "connect_cards"];

/** The hub features every type had before they became switchable. */
const HUB_BASICS: FeatureKey[] = ["announcements", "connect_cards"];

/** Starter event types every new organization gets. They can rename or delete them. */
export const STARTER_TYPES: { name: string; features: FeatureKey[] }[] = [
  { name: "Meetup", features: ["location", "registration", "on_the_day", ...HUB_BASICS] },
  { name: "Dinner", features: ["location", "parking", "registration", "food", "on_the_day", ...HUB_BASICS] },
  { name: "Workshop", features: ["location", "parking", "registration", "agenda", "speakers", "food", ...HUB_BASICS] },
  { name: "Hackathon", features: ["location", "parking", "registration", "agenda", "food", "hackathon", "perks", "on_the_day", ...HUB_BASICS] },
  { name: "Conference", features: ["location", "parking", "registration", "agenda", "speakers", "food", "perks", "on_the_day", ...HUB_BASICS] },
  // A light type for gatherings like a Christmas dinner: just updates, sign-up forms and meeting people.
  { name: "Social", features: ["on_the_day", "announcements", "activity_forms", "connect_cards"] },
];

export type AddonKey = "participant_hub" | "integrations" | "reporting" | "custom_branding";

export const ADDONS: { key: AddonKey; label: string; body: string }[] = [
  {
    key: "participant_hub",
    label: "Participant hub",
    body: "A signed-in hub for attendees: My Schedule, meal preferences, profiles with share QR codes, contacts and announcements.",
  },
  {
    key: "integrations",
    label: "Luma and webhooks",
    body: "Bring registrations in from Luma or any app that can send a webhook (Zapier, Google Forms, Typeform…).",
  },
  {
    key: "reporting",
    label: "Reporting",
    body: "Registrations, check-ins, saved schedules and meal needs for each event, with CSV download.",
  },
  {
    key: "custom_branding",
    label: "Custom branding",
    body: "Full control of your pages' look: any colors, your font and logo, and extra CSS. Without it you pick from preset themes.",
  },
];

export const BASIC_PLAN = "Your organization page and public event pages are free. Add-ons switch on extra tools.";

export const RESOURCE_KINDS = [
  { key: "slides", label: "Slides" },
  { key: "recording", label: "Recording" },
  { key: "doc", label: "Document" },
  { key: "code", label: "Code" },
  { key: "link", label: "Link" },
];
