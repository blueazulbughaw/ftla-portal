/** The movable sections of a public event page, in their usual order. */
export const EVENT_SECTIONS: { key: string; label: string }[] = [
  { key: "know", label: "Know before you go" },
  { key: "day", label: "Agenda" },
  { key: "where", label: "Where (address and map)" },
  { key: "registration", label: "Registration and check-in" },
  { key: "park", label: "How to park" },
  { key: "speakers", label: "Speakers" },
  { key: "food", label: "Food" },
  { key: "perks", label: "Perks" },
  { key: "activities", label: "Sign-ups and forms" },
  { key: "parking", label: "Parking maps" },
  { key: "spotlight", label: "Partner spotlight" },
  { key: "tracks", label: "Hackathon: tracks" },
  { key: "media", label: "Hackathon: video and custom HTML" },
  { key: "build", label: "Hackathon: how teams build" },
  { key: "rules", label: "Hackathon: rules" },
  { key: "demos", label: "Hackathon: submitting and demos" },
  { key: "judging", label: "Hackathon: judging" },
  { key: "people", label: "Hackathon: mentors and judges" },
  { key: "worship", label: "Worship" },
  { key: "slides", label: "Slides" },
  { key: "give", label: "Giving" },
  { key: "next", label: "What comes next" },
  { key: "files", label: "Files and links" },
];

const DEFAULT_KEYS = EVENT_SECTIONS.map((s) => s.key);

/**
 * The saved order, cleaned: unknown keys dropped, and any section missing from it
 * (like one added later) put back after the section it usually follows.
 */
export function sectionOrder(saved?: string[] | null): string[] {
  const out = (saved ?? []).filter((k, i, a) => DEFAULT_KEYS.includes(k) && a.indexOf(k) === i);
  DEFAULT_KEYS.forEach((k, i) => {
    if (out.includes(k)) return;
    const before = DEFAULT_KEYS.slice(0, i).reverse().find((p) => out.includes(p));
    out.splice(before ? out.indexOf(before) + 1 : 0, 0, k);
  });
  return out;
}
