"use client";

import { useRef, useState } from "react";
import Icon, { type AnyIcon } from "@/components/Icon";
import { ONCE_TYPES, SECTION_TYPES, typeName, type Section, type SectionItem, type SectionType } from "@/lib/home";

const newId = (t: string) => `${t}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** A picture and a colour for each kind of section, so the list reads at a glance. */
const LOOK: Record<SectionType, { icon: AnyIcon; tint: string }> = {
  hero: { icon: "megaphone", tint: "t-hero" },
  events: { icon: "calendar", tint: "t-events" },
  text: { icon: "book", tint: "t-text" },
  cards: { icon: "grid", tint: "t-cards" },
  links: { icon: "external", tint: "t-links" },
  people: { icon: "users", tint: "t-people" },
  donate: { icon: "gift", tint: "t-donate" },
  html: { icon: "laptop", tint: "t-html" },
  video: { icon: "play", tint: "t-events" },
};

/** What each item column is called, for sections that have a list of items. */
const ITEM_COLS: Partial<Record<SectionType, { title: string; body?: string; url?: string; add: string }>> = {
  cards: { title: "Card title", body: "Details", add: "Add a card" },
  links: { title: "Button text", body: "Short description", url: "Link", add: "Add a link" },
  people: { title: "Name", body: "Role", add: "Add a person" },
  donate: { title: "Button text", url: "Link", add: "Add a donate link" },
};

type Row = Section & { open?: boolean };

/** The items of a Cards, Links or Team section: one row per item, with boxes instead of "a | b | c" lines. */
function Items({ type, items: given, onChange }: { type: SectionType; items: SectionItem[]; onChange: (v: SectionItem[]) => void }) {
  const c = ITEM_COLS[type]!;
  // Donate always shows a link box to fill in, even before any link is saved.
  const items = given.length || type !== "donate" ? given : [{ title: "Donate" }];
  const set = (i: number, p: Partial<SectionItem>) => onChange(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="he-items">
      {items.map((it, i) => (
        <div key={i} className="he-item">
          <span className="he-item-n">{i + 1}</span>
          <div className="he-item-fields">
            <label>{c.title}<input value={it.title} maxLength={160} onChange={(e) => set(i, { title: e.target.value })} /></label>
            {c.body && <label>{c.body}<input value={it.body ?? ""} maxLength={400} onChange={(e) => set(i, { body: e.target.value || undefined })} /></label>}
            {c.url && <label>{c.url}<input type="url" value={it.url ?? ""} placeholder="https://" maxLength={500} onChange={(e) => set(i, { url: e.target.value || undefined })} /></label>}
          </div>
          <button type="button" className="icon-btn" aria-label={`Remove item ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      <button type="button" className="btn small ghost-plain" onClick={() => onChange([...items, { title: "" }])}>+ {c.add}</button>
    </div>
  );
}

/**
 * The homepage builder. Each section is a card: drag it by its handle (or use the arrows) to move it,
 * switch it on or off, open it to edit, or remove it. New sections are picked from a gallery.
 */
export default function HomeEditor({ initial, orgSlug }: { initial: Section[]; orgSlug: string }) {
  const [rows, setRows] = useState<Row[]>(initial);
  const [picking, setPicking] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null);

  const update = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const moveTo = (from: number, to: number) =>
    setRows((r) => {
      if (to < 0 || to >= r.length || to === from) return r;
      const c = [...r];
      const [x] = c.splice(from, 1);
      c.splice(to, 0, x);
      return c;
    });
  const add = (type: SectionType) => {
    setRows((r) => [...r, { id: newId(type), type, title: type === "events" ? "Upcoming events" : typeName(type), extra: type === "events" || type === "hero" ? true : undefined, items: ITEM_COLS[type] ? [{ title: type === "donate" ? "Donate" : "" }] : undefined, open: true }]);
    setPicking(false);
  };

  // Drag by the handle with a mouse, finger or pen. The card follows the pointer's place in the list.
  const startDrag = (e: React.PointerEvent, id: string) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDragging(id);
  };
  const onDrag = (e: React.PointerEvent) => {
    if (!dragging || !list.current) return;
    const cards = [...list.current.querySelectorAll<HTMLElement>(":scope > li")];
    const from = rows.findIndex((r) => r.id === dragging);
    // The card under the pointer: past its middle, take its place.
    const to = cards.findIndex((el) => {
      const b = el.getBoundingClientRect();
      return e.clientY >= b.top && e.clientY <= b.bottom;
    });
    if (to === -1 || to === from) return;
    const b = cards[to].getBoundingClientRect();
    const past = to > from ? e.clientY > b.top + b.height / 2 : e.clientY < b.top + b.height / 2;
    if (past) moveTo(from, to);
  };
  const endDrag = () => setDragging(null);

  const saved = JSON.stringify(
    rows.map((r) => {
      const { open, ...s } = r;
      void open;
      return { ...s, items: ITEM_COLS[s.type] ? (s.items ?? []).filter((x) => x.title.trim()) : undefined };
    }),
  );

  return (
    <div className="home-editor">
      <input type="hidden" name="sections_json" value={saved} />
      <p className="soft small he-tip">Drag a section by <span className="he-grip-sample" aria-hidden="true">⠿</span> to move it, or use the arrows. The page shows them top to bottom, in this order.</p>
      {rows.length === 0 && <p className="soft">Your homepage is empty. Add a section below.</p>}
      <ol className="he-list" ref={list} onPointerMove={onDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
        {rows.map((s, i) => {
          const look = LOOK[s.type];
          return (
            <li key={s.id} className={`he-card ${s.hidden ? "is-hidden" : ""} ${dragging === s.id ? "is-dragging" : ""} ${s.open ? "is-open" : ""}`}>
              <div className="he-head">
                <button type="button" className="he-grip" aria-label={`Drag to move ${typeName(s.type)}`} onPointerDown={(e) => startDrag(e, s.id)}>⠿</button>
                <span className={`he-ico ${look.tint}`}><Icon name={look.icon} size={20} /></span>
                <button type="button" className="he-name" onClick={() => update(i, { open: !s.open })} aria-expanded={!!s.open}>
                  <b>{s.title || typeName(s.type)}</b>
                  <span className="soft small">{typeName(s.type)}{s.hidden ? " · Hidden" : ""}</span>
                </button>
                <span className="he-tools">
                  <label className="switch" title={s.hidden ? "Hidden from the page" : "Showing on the page"}>
                    <input type="checkbox" role="switch" checked={!s.hidden} onChange={(e) => update(i, { hidden: !e.target.checked })} aria-label={`Show ${typeName(s.type)} on the page`} />
                    <span aria-hidden="true" />
                  </label>
                  <button type="button" className="icon-btn" onClick={() => moveTo(i, i - 1)} disabled={i === 0} aria-label="Move up">↑</button>
                  <button type="button" className="icon-btn" onClick={() => moveTo(i, i + 1)} disabled={i === rows.length - 1} aria-label="Move down">↓</button>
                  <button type="button" className="btn small ghost-plain he-edit" onClick={() => update(i, { open: !s.open })}>{s.open ? "Done" : "Edit"}</button>
                </span>
              </div>
              {s.open && (
                <div className="he-body form">
                  <div className="form two">
                    {s.type !== "donate" && <label>Small label<input value={s.label ?? ""} maxLength={120} onChange={(e) => update(i, { label: e.target.value })} placeholder="What's coming up" /></label>}
                    <label>Heading<input value={s.title ?? ""} maxLength={200} onChange={(e) => update(i, { title: e.target.value })} /></label>
                  </div>
                  {s.type !== "html" && (
                    <label>{s.type === "text" ? "Text" : "Intro"}<textarea rows={s.type === "text" ? 6 : 3} value={s.body ?? ""} maxLength={5000} onChange={(e) => update(i, { body: e.target.value })} /></label>
                  )}
                  {s.type === "people" ? (
                    <p className="notice">
                      This section lists the members ticked as <b>Lead</b>, with their titles and photos, automatically.
                      Tick Lead on the <a href={`/${orgSlug}/admin/community`}>Members</a> page and pick titles on the <a href={`/${orgSlug}/admin/leads`}>Leads</a> page.
                    </p>
                  ) : (
                    ITEM_COLS[s.type] && <Items type={s.type} items={s.items ?? []} onChange={(items) => update(i, { items })} />
                  )}
                  {s.type === "video" && (
                    <label>
                      Video link
                      <input type="url" value={s.video ?? ""} maxLength={500} placeholder="https://www.youtube.com/watch?v=..." onChange={(e) => update(i, { video: e.target.value || undefined })} />
                      <span className="soft small hint">Paste a YouTube, Vimeo or Loom link. It plays right on your homepage.</span>
                    </label>
                  )}
                  {s.type === "html" && (
                    <label>
                      HTML
                      <textarea rows={10} className="mono" value={s.html ?? ""} maxLength={50000} onChange={(e) => update(i, { html: e.target.value })} placeholder="<div>...</div>" />
                      <span className="soft small hint">Scripts are removed for safety. Embeds work from YouTube, Vimeo, Google (Maps, Forms, Calendar), Luma, Spotify, Loom, Typeform and Tally.</span>
                    </label>
                  )}
                  {s.type === "hero" && <label className="inline"><input type="checkbox" checked={!!s.extra} onChange={(e) => update(i, { extra: e.target.checked })} /> Show the next event</label>}
                  {s.type === "events" && <label className="inline"><input type="checkbox" checked={!!s.extra} onChange={(e) => update(i, { extra: e.target.checked })} /> Also list past events</label>}
                  <div className="row he-foot">
                    <button
                      type="button"
                      className="btn small ghost-plain he-remove"
                      onClick={() => {
                        if (confirm(`Remove the "${s.title || typeName(s.type)}" section? You can add it again later.`)) setRows(rows.filter((_, j) => j !== i));
                      }}
                    >
                      <Icon name="trash" size={16} /> Remove section
                    </button>
                    <button type="button" className="btn small" onClick={() => update(i, { open: false })}>Done</button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {picking ? (
        <div className="he-gallery" role="group" aria-label="Choose a section to add">
          {SECTION_TYPES.map((t) => {
            // Banner, Donate and Team can be added once; the rest as many times as you like.
            const taken = ONCE_TYPES.includes(t.type) && rows.some((r) => r.type === t.type);
            return (
              <button key={t.type} type="button" className="he-pick" onClick={() => add(t.type)} disabled={taken} title={taken ? "Already on your homepage" : undefined}>
                <span className={`he-ico ${LOOK[t.type].tint}`}><Icon name={LOOK[t.type].icon} size={20} /></span>
                <b>{t.name}</b>
                <span className="soft small">{taken ? "Already on your homepage. Only one is allowed." : t.help}</span>
              </button>
            );
          })}
          <button type="button" className="btn ghost-plain small he-cancel" onClick={() => setPicking(false)}>Cancel</button>
        </div>
      ) : (
        <button type="button" className="btn he-add" onClick={() => setPicking(true)}>+ Add a section</button>
      )}
    </div>
  );
}
