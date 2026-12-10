// ============================================================
// The richer parts of an event page: quick links, parking maps, a partner spotlight,
// how teams build, rules, demos, judging, worship, slides and giving.
// They live in the event's details as `page`. Every part is optional and only shows when filled in.
// The admin edits them as plain text boxes: one item per line, parts separated by " | ".
// ============================================================

export type Pair = { name: string; body?: string };

export type ParkingMap = {
  /** The tab name, like "On site · 75 spots". */
  label: string;
  /** The map picture shown on the page, and an optional larger one for "View full size". */
  image: string;
  full?: string;
  items: { badge: string; name: string; body?: string; walk?: string }[];
  note?: string;
};

export type Phase = { name: string; when?: string; tagline?: string; words?: string[]; steps: Pair[] };

export type EventPage = {
  /** Big tiles under the banner. A link can be a section on the page, like #parking. */
  quickLinks?: { title: string; body?: string; url: string }[];
  bring?: string[];
  parkingIntro?: string;
  parkingMaps?: ParkingMap[];
  /** A partner or cause in numbers, like "Meet Baptize The World". */
  spotlight?: { eyebrow?: string; title: string; body?: string; stats: { value: string; label: string }[]; note?: string; highlight?: string };
  trackIntro?: string;
  goodLooksLike?: { title: string; note?: string; items: Pair[] };
  /** How teams work through the day, like the Create Cycle. */
  process?: { title: string; eyebrow?: string; body?: string; phases: Phase[]; template?: { label: string; text: string }; tips?: Pair[] };
  rules?: (Pair & { key?: boolean })[];
  rulesNote?: string;
  submit?: { title?: string; body?: string; items: string[] };
  demo?: { title?: string; body?: string; steps: { time: string; name: string; body?: string; key?: boolean }[]; tips: string[] };
  judging?: { body?: string; criteria: { name: string; question: string; five: string }[]; honors: { label?: string; name: string; body: string }[]; prize?: string };
  people?: { title?: string; points?: string[]; list: { name: string; role: string }[] };
  worship?: { time?: string; body?: string; songs: { title: string; artist?: string; url?: string }[] };
  slides?: { title: string; image: string; chapter?: string }[];
  give?: { title?: string; eyebrow?: string; body?: string; url?: string; levels: { amount: string; body: string }[] };
  /** Other things coming up, shown under giving. */
  next?: { label?: string; title: string; body?: string; url?: string }[];
  /** A line about the host shown at the bottom of the page. */
  hostAbout?: string;
  /** Hackathon: a video (YouTube, Vimeo or Loom) and custom HTML, cleaned before it is saved and shown. */
  hackMedia?: { title?: string; video?: string; html?: string };
};

// ---------- reading the text boxes ----------

const lines = (s: string) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const parts = (l: string) => l.split("|").map((p) => p.trim());
const cut = (s: string | undefined, n: number) => (s ?? "").trim().slice(0, n);
/** Keeps page links (#parking, /events/...) and adds https:// to bare web addresses. */
export const link = (u: string) => (u && !/^(https?:\/\/|\/|#|mailto:)/i.test(u) ? `https://${u}` : u);
const isKey = (p?: string) => (p ?? "").toLowerCase() === "key";
const opt = <T,>(v: T | undefined | "") => (v === "" || v === undefined ? undefined : v);

/** Rows grouped under "## Heading | more | parts" lines. "* a, b" lines are words and "> text" lines are notes. */
function blocks(text: string) {
  type B = { head: string[]; rows: string[][]; words: string[]; notes: string[] };
  const out: B[] = [];
  for (const l of lines(text)) {
    if (l.startsWith("##")) {
      out.push({ head: parts(l.replace(/^#+\s*/, "")), rows: [], words: [], notes: [] });
      continue;
    }
    if (!out.length) out.push({ head: [""], rows: [], words: [], notes: [] });
    const b = out[out.length - 1];
    if (l.startsWith(">")) b.notes.push(l.slice(1).trim());
    else if (l.startsWith("*")) b.words.push(...l.slice(1).split(",").map((w) => w.trim()).filter(Boolean));
    else b.rows.push(parts(l));
  }
  return out;
}

const rows = (text: string, max = 40) => lines(text).slice(0, max).map(parts);
const pairs = (text: string): Pair[] => rows(text).map(([name = "", body = ""]) => ({ name: cut(name, 120), body: opt(cut(body, 400)) })).filter((p) => p.name);

export const FORMATS_PAGE = {
  quickLinks: "Title | Short note | Link or #section",
  pairs: "Title | Short explanation",
  parkingMaps: "## Tab name | Map picture link | Full size picture link\nA | Lot name | Details | Walk time\n> A note under the map",
  stats: "17,910 | baptisms",
  process: "## Phase | 10:30 to 11:00 | One line about it\n* Word, Word, Word\nStep | What it means",
  rules: "Rule | Short explanation | key (to highlight it)",
  demo: "0:00 to 0:30 | Step | What to show | key",
  criteria: "Criterion | The question | Scores a 5 when",
  honors: "Label | Honor name | What it means",
  people: "Name | Role",
  songs: "Song | Artist | Link",
  slides: "Title | Picture link | Section",
  levels: "$50 | What it pays for",
  next: "Label | Title | Date and place | Link",
};

/** Reads every p_ field of the event form into a page. Empty parts are left out. */
export function readPage(get: (k: string) => string): EventPage | undefined {
  const s = (k: string, n = 300) => cut(get(k), n) || undefined;
  const list = (k: string) => lines(get(k)).map((l) => cut(l, 300)).slice(0, 40);

  const page: EventPage = {
    quickLinks: rows(get("quick_links"), 16)
      .map(([title = "", body = "", url = ""]) => ({ title: cut(title, 60), body: opt(cut(body, 160)), url: link(cut(url, 500)) }))
      .filter((q) => q.title && q.url),
    bring: list("bring"),
    parkingIntro: s("parking_intro", 500),
    parkingMaps: blocks(get("parking_maps"))
      .filter((b) => b.head[0] && b.head[1])
      .slice(0, 6)
      .map((b) => ({
        label: cut(b.head[0], 60),
        image: link(cut(b.head[1], 500)),
        full: opt(link(cut(b.head[2], 500))),
        items: b.rows.map(([badge = "", name = "", body = "", walk = ""]) => ({ badge: cut(badge, 4), name: cut(name, 120), body: opt(cut(body, 300)), walk: opt(cut(walk, 20)) })).filter((i) => i.name),
        note: opt(cut(b.notes.join(" "), 600)),
      })),
    spotlight: s("spot_title", 120)
      ? {
          eyebrow: s("spot_eyebrow", 80),
          title: s("spot_title", 120)!,
          body: s("spot_body", 500),
          stats: rows(get("spot_stats"), 6).map(([value = "", label = ""]) => ({ value: cut(value, 20), label: cut(label, 60) })).filter((x) => x.value),
          note: s("spot_note", 200),
          highlight: s("spot_highlight", 120),
        }
      : undefined,
    trackIntro: s("track_intro", 500),
    goodLooksLike: pairs(get("good")).length ? { title: s("good_title", 80) ?? "What good looks like", note: s("good_note", 200), items: pairs(get("good")) } : undefined,
    process: blocks(get("phases")).some((b) => b.head[0])
      ? {
          title: s("process_title", 80) ?? "How we build",
          eyebrow: s("process_eyebrow", 80),
          body: s("process_body", 500),
          phases: blocks(get("phases"))
            .filter((b) => b.head[0])
            .slice(0, 6)
            .map((b) => ({
              name: cut(b.head[0], 40),
              when: opt(cut(b.head[1], 40)),
              tagline: opt(cut(b.head[2], 160)),
              words: b.words.length ? b.words.slice(0, 8) : undefined,
              steps: b.rows.map(([name = "", body = ""]) => ({ name: cut(name, 80), body: opt(cut(body, 300)) })).filter((x) => x.name),
            })),
          template: s("template_text", 300) ? { label: s("template_label", 80) ?? "Name your direction", text: s("template_text", 300)! } : undefined,
          tips: pairs(get("team_tips")),
        }
      : undefined,
    rules: rows(get("rules2")).map(([name = "", body = "", k]) => ({ name: cut(name, 80), body: opt(cut(body, 300)), key: isKey(k) || undefined })).filter((r) => r.name),
    rulesNote: s("rules_note", 600),
    submit: list("submit_items").length || s("submit_title") ? { title: s("submit_title", 80), body: s("submit_body", 300), items: list("submit_items") } : undefined,
    demo: rows(get("demo_steps")).length
      ? {
          title: s("demo_title", 80),
          body: s("demo_body", 300),
          steps: rows(get("demo_steps"), 8).map(([time = "", name = "", body = "", k]) => ({ time: cut(time, 30), name: cut(name, 60), body: opt(cut(body, 200)), key: isKey(k) || undefined })).filter((x) => x.name),
          tips: list("demo_tips").slice(0, 6),
        }
      : undefined,
    judging:
      rows(get("criteria")).length || rows(get("honors")).length
        ? {
            body: s("judging_body", 500),
            criteria: rows(get("criteria"), 8).map(([name = "", question = "", five = ""]) => ({ name: cut(name, 80), question: cut(question, 300), five: cut(five, 300) })).filter((c) => c.name),
            honors: rows(get("honors"), 8).map(([label = "", name = "", body = ""]) => ({ label: opt(cut(label, 60)), name: cut(name, 80), body: cut(body, 300) })).filter((h) => h.name),
            prize: s("prize", 300),
          }
        : undefined,
    people: rows(get("people")).length
      ? { title: s("people_title", 120), points: list("people_points").slice(0, 6), list: rows(get("people"), 40).map(([name = "", role = ""]) => ({ name: cut(name, 80), role: cut(role, 120) })).filter((p) => p.name) }
      : undefined,
    worship: rows(get("songs")).length
      ? { time: s("worship_time", 20), body: s("worship_body", 300), songs: rows(get("songs"), 12).map(([title = "", artist = "", url = ""]) => ({ title: cut(title, 80), artist: opt(cut(artist, 80)), url: opt(link(cut(url, 500))) })).filter((x) => x.title) }
      : undefined,
    slides: rows(get("slides"), 200).map(([title = "", image = "", chapter = ""]) => ({ title: cut(title, 120), image: link(cut(image, 500)), chapter: opt(cut(chapter, 60)) })).filter((x) => x.image),
    give: rows(get("give_levels")).length || s("give_url")
      ? {
          eyebrow: s("give_eyebrow", 80),
          title: s("give_title", 80),
          body: s("give_body", 300),
          url: opt(link(cut(get("give_url"), 500))),
          levels: rows(get("give_levels"), 6).map(([amount = "", body = ""]) => ({ amount: cut(amount, 12), body: cut(body, 120) })).filter((x) => x.amount),
        }
      : undefined,
    next: rows(get("next"), 6).map(([label = "", title = "", body = "", url = ""]) => ({ label: opt(cut(label, 60)), title: cut(title, 120), body: opt(cut(body, 200)), url: opt(link(cut(url, 500))) })).filter((x) => x.title),
    hostAbout: s("host_about", 400),
    hackMedia: s("hack_video", 500) || s("hack_html", 50000)
      ? { title: s("hack_media_title", 120), video: opt(link(cut(get("hack_video"), 500))), html: s("hack_html", 50000) }
      : undefined,
  };
  // Drop empty lists so the saved details stay small.
  for (const [k, v] of Object.entries(page)) if (v === undefined || (Array.isArray(v) && v.length === 0)) delete (page as Record<string, unknown>)[k];
  return Object.keys(page).length ? page : undefined;
}

// ---------- writing them back into the text boxes ----------

const join = (...p: (string | undefined | boolean)[]) => p.map((x) => (x === true ? "key" : x || "")).join(" | ").replace(/( \| )+$/, "");

export function pageText(p: EventPage = {}): Record<string, string> {
  return {
    quick_links: (p.quickLinks ?? []).map((q) => join(q.title, q.body, q.url)).join("\n"),
    bring: (p.bring ?? []).join("\n"),
    parking_intro: p.parkingIntro ?? "",
    parking_maps: (p.parkingMaps ?? [])
      .map((m) => [join(`## ${m.label}`, m.image, m.full), ...m.items.map((i) => join(i.badge, i.name, i.body, i.walk)), ...(m.note ? [`> ${m.note}`] : [])].join("\n"))
      .join("\n\n"),
    spot_eyebrow: p.spotlight?.eyebrow ?? "",
    spot_title: p.spotlight?.title ?? "",
    spot_body: p.spotlight?.body ?? "",
    spot_stats: (p.spotlight?.stats ?? []).map((x) => join(x.value, x.label)).join("\n"),
    spot_note: p.spotlight?.note ?? "",
    spot_highlight: p.spotlight?.highlight ?? "",
    track_intro: p.trackIntro ?? "",
    good_title: p.goodLooksLike?.title ?? "",
    good_note: p.goodLooksLike?.note ?? "",
    good: (p.goodLooksLike?.items ?? []).map((x) => join(x.name, x.body)).join("\n"),
    process_title: p.process?.title ?? "",
    process_eyebrow: p.process?.eyebrow ?? "",
    process_body: p.process?.body ?? "",
    phases: (p.process?.phases ?? [])
      .map((ph) => [join(`## ${ph.name}`, ph.when, ph.tagline), ...(ph.words?.length ? [`* ${ph.words.join(", ")}`] : []), ...ph.steps.map((x) => join(x.name, x.body))].join("\n"))
      .join("\n\n"),
    template_label: p.process?.template?.label ?? "",
    template_text: p.process?.template?.text ?? "",
    team_tips: (p.process?.tips ?? []).map((x) => join(x.name, x.body)).join("\n"),
    rules2: (p.rules ?? []).map((r) => join(r.name, r.body, r.key)).join("\n"),
    rules_note: p.rulesNote ?? "",
    submit_title: p.submit?.title ?? "",
    submit_body: p.submit?.body ?? "",
    submit_items: (p.submit?.items ?? []).join("\n"),
    demo_title: p.demo?.title ?? "",
    demo_body: p.demo?.body ?? "",
    demo_steps: (p.demo?.steps ?? []).map((x) => join(x.time, x.name, x.body, x.key)).join("\n"),
    demo_tips: (p.demo?.tips ?? []).join("\n"),
    judging_body: p.judging?.body ?? "",
    criteria: (p.judging?.criteria ?? []).map((c) => join(c.name, c.question, c.five)).join("\n"),
    honors: (p.judging?.honors ?? []).map((h) => join(h.label, h.name, h.body)).join("\n"),
    prize: p.judging?.prize ?? "",
    people_title: p.people?.title ?? "",
    people_points: (p.people?.points ?? []).join("\n"),
    people: (p.people?.list ?? []).map((x) => join(x.name, x.role)).join("\n"),
    worship_time: p.worship?.time ?? "",
    worship_body: p.worship?.body ?? "",
    songs: (p.worship?.songs ?? []).map((x) => join(x.title, x.artist, x.url)).join("\n"),
    slides: (p.slides ?? []).map((x) => join(x.title, x.image, x.chapter)).join("\n"),
    give_eyebrow: p.give?.eyebrow ?? "",
    give_title: p.give?.title ?? "",
    give_body: p.give?.body ?? "",
    give_url: p.give?.url ?? "",
    give_levels: (p.give?.levels ?? []).map((x) => join(x.amount, x.body)).join("\n"),
    next: (p.next ?? []).map((x) => join(x.label, x.title, x.body, x.url)).join("\n"),
    host_about: p.hostAbout ?? "",
    hack_media_title: p.hackMedia?.title ?? "",
    hack_video: p.hackMedia?.video ?? "",
    hack_html: p.hackMedia?.html ?? "",
  };
}
