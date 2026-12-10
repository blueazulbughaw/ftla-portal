/** One tab of the event editor. onlyWith: the tab shows only while that section is switched on. */
export type EditorTab = { key: string; label: string; hint: string; onlyWith?: string };

/** The event editor's tabs, in the order of the public event page. */
export const EDITOR_TABS: EditorTab[] = [
  { key: "basics", label: "Basics", hint: "What the event is, its type, and whether it's published." },
  { key: "before", label: "Before you go", hint: "What people need before they arrive: things to know, registration, getting there and parking." },
  { key: "day", label: "The day", hint: "What happens at the event: the agenda, food, worship, sign-ups and perks." },
  { key: "hackathon", label: "Hackathon", hint: "Tracks, how teams build, rules, demos, judging and mentors." },
  { key: "people", label: "People", hint: "Hosts and speakers, then the organizations behind it and a partner spotlight." },
  { key: "after", label: "After", hint: "The survey, slides and links, giving, and what comes next." },
  { key: "hub", label: "Hub only", hint: "Things only signed-in attendees see in the hub." },
];
