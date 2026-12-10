import Link from "next/link";
import { saveEvent } from "@/app/manage/actions";
import SectionCard from "./SectionCard";
import AutoSave from "./AutoSave";
import EditorTabs from "./EditorTabs";
import PageOrder from "./PageOrder";
import { EDITOR_TABS } from "@/lib/editor-tabs";
import PeoplePicker, { type Member } from "./PeoplePicker";
import Icon, { type AnyIcon } from "@/components/Icon";
import { DEFAULT_FEATURES, DEFAULT_PUBLIC, FEATURES, PUBLIC_SECTIONS, type FeatureKey } from "@/lib/features";
import type { EventDetails, EventRow, Org } from "@/lib/data";
import { DEFAULT_SESSION_KINDS, SPEAKER_KINDS } from "@/lib/hub";
import AgendaEditor, { AgendaProvider, SpeakersEditor } from "./AgendaEditor";
import TypeDefaults from "./TypeDefaults";
import RowsField from "./RowsField";
import GroupsField from "./GroupsField";
import TagsField from "./TagsField";
import TimeRangeField from "./TimeRangeField";
import EntryField from "./EntryField";
import {
  listToText,
  mealsToText,
  pairsToText,
  tracksToText,
  parkingToText,
  artifactsToText,
  activitiesToText,
  partnersToText,
  surveyToText,
  STARTER_SURVEY,
} from "@/lib/details-format";
import { pageText } from "@/lib/event-page";

/** A picture and a colour for each section, like the Homepage sections editor. */
const SECTION_LOOK: Record<FeatureKey, { icon: AnyIcon; tint: string }> = {
  location: { icon: "pin", tint: "t-links" },
  parking: { icon: "car", tint: "t-links" },
  registration: { icon: "ticket", tint: "t-events" },
  agenda: { icon: "calendar", tint: "t-events" },
  speakers: { icon: "users", tint: "t-people" },
  food: { icon: "food", tint: "t-donate" },
  hackathon: { icon: "laptop", tint: "t-html" },
  perks: { icon: "gift", tint: "t-people" },
  on_the_day: { icon: "help", tint: "t-hero" },
  announcements: { icon: "megaphone", tint: "t-hero" },
  activity_forms: { icon: "message", tint: "t-cards" },
  connect_cards: { icon: "card", tint: "t-text" },
};

type Type = { id: string; name: string; features: FeatureKey[] };
/** Someone on the organization's team (admin or organizer) who can host an event. */
export type TeamPerson = { id: string; name: string; role: string };

/** Registration sites: the choice sets the event page's button text. */
const REGISTER_SITES = [
  { label: "Luma", value: "Register on Luma", hosts: ["lu.ma", "luma.com"] },
  { label: "Partiful", value: "RSVP on Partiful", hosts: ["partiful.com"] },
  { label: "Eventbrite", value: "Get tickets on Eventbrite", hosts: ["eventbrite."] },
  { label: "Other", value: "", hosts: [] as string[] },
];

/** The saved button text, else a guess from the registration link's address. */
function registerLabelFor(label?: string | null, url?: string | null): string {
  if (label) return label;
  const site = url ? REGISTER_SITES.find((s) => s.hosts.some((h) => url.includes(h))) : undefined;
  return site?.value ?? "";
}

/** A group of fields that belongs to one tab. */
function Group({ tab, title, children }: { tab: string; title?: string; children: React.ReactNode }) {
  return (
    <section className="block ed-group" data-tab={tab}>
      {title && <h2 className="h3">{title}</h2>}
      {children}
    </section>
  );
}

/** A small titled group inside a tab, so related fields sit together. */
function Sub({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="ed-sub">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

/** A folded card for page parts that aren't switchable sections (worship, slides, giving...). */
function Part({ title, help, filled, icon, tint, children }: { title: string; help: string; filled: boolean; icon: AnyIcon; tint: string; children: React.ReactNode }) {
  return (
    <details className="page-part he-card">
      <summary>
        <span className={`he-ico ${tint}`}><Icon name={icon} size={20} /></span>
        <span className="pp-sum"><b>{title}</b><span className="soft small">{help}</span></span>
        <span className={`pill ${filled ? "" : "soon"}`}>{filled ? "Filled in" : "Empty"}</span>
      </summary>
      <div className="form part-body">{children}</div>
    </details>
  );
}

// The add/edit event form, in tabs that follow the public event page from top to bottom.
// Every field stays in the one form, so autosave and Save keep everything.
export default function EventForm({ org, types, event, team = [], members = [], titleOutside = false }: { org: Org; types: Type[]; event?: EventRow; team?: TeamPerson[]; members?: Member[]; titleOutside?: boolean }) {
  const d: EventDetails = event?.details ?? {};
  const h = d.hackathon;
  // Switched on: what this event saved, else what its type usually has.
  const typeOf = (id?: string | null) => types.find((t) => t.id === id);
  const startType = typeOf(event?.type_id ?? types[0]?.id);
  const onNow: FeatureKey[] = event?.features ?? startType?.features ?? DEFAULT_FEATURES;
  const feature = (k: FeatureKey) => FEATURES.find((f) => f.key === k)!;
  const mapOn = d.showMap !== false;
  const publicNow = d.publicSections ?? DEFAULT_PUBLIC;
  const pageFields = pageText(d.page);
  // Rules and judging are typed once, on the page lists; the hub shows their names.
  // Short hub lists saved before carry over into the page lists here.
  const P: Record<string, string> = {
    ...pageFields,
    rules2: pageFields.rules2 || (h?.rules ?? []).join("\n"),
    criteria: pageFields.criteria || (h?.judging ?? []).join("\n"),
  };

  const PublicTick = ({ k }: { k: FeatureKey }) => (
    <label className="inline public-tick">
      <input type="checkbox" name="public_sections" value={k} defaultChecked={publicNow.includes(k)} /> Show on the public event page
      <span className="soft small hint">Off: only people in the attendee hub see it.</span>
    </label>
  );
  /** One switchable section: a card with its switch; Edit opens its settings. */
  const Section = ({ k, id, children }: { k: FeatureKey; id?: string; children?: React.ReactNode }) => {
    const f = feature(k);
    const canPublic = PUBLIC_SECTIONS.includes(k);
    const look = SECTION_LOOK[k];
    return (
      <SectionCard k={k} id={id} label={f.label} help={f.help} icon={look.icon} tint={look.tint} defaultOn={onNow.includes(f.key)}>
        {canPublic || children ? (
          <>
            {canPublic && <PublicTick k={k} />}
            {children}
          </>
        ) : null}
      </SectionCard>
    );
  };

  // Small helpers for the event page parts (saved under details.page).
  const T = ({ k, label, rows = 3, ph }: { k: string; label: string; rows?: number; ph?: string }) => (
    <label>{label}<textarea name={`p_${k}`} rows={rows} defaultValue={P[k]} placeholder={ph} /></label>
  );
  const R = ({ k, label, add, cols, hint }: { k: string; label: string; add: string; cols: React.ComponentProps<typeof RowsField>["cols"]; hint?: string }) => (
    <RowsField name={`p_${k}`} label={label} addLabel={add} initial={P[k]} cols={cols} hint={hint} />
  );
  const L = ({ k, label, add, ph }: { k: string; label: string; add: string; ph: string }) => <R k={k} label={label} add={add} cols={[{ label, placeholder: ph }]} />;
  const I = ({ k, label, ph }: { k: string; label: string; ph?: string }) => <label>{label}<input name={`p_${k}`} defaultValue={P[k]} placeholder={ph} /></label>;

  return (
    <form action={saveEvent} id="event-form" className="form event-form" data-active="basics" {...(event ? {} : { "data-warn-unsaved": true })}>
      <input type="hidden" name="org_slug" value={org.slug} />
      <input type="hidden" name="org_id" value={org.id} />
      {event && <input type="hidden" name="event_id" value={event.id} />}
      {/* Location is always on: every event has a date, time and place. */}
      <input type="hidden" name="features" value="location" />
      <input type="hidden" name="public_sections_field" value="1" />
      <input type="hidden" name="features_field" value="1" />
      <input type="hidden" name="d_hosts_field" value="1" />

      {/* On an existing event the tabs are in the one row above (with Planning and the rest). */}
      {!titleOutside && <EditorTabs formId="event-form" tabs={EDITOR_TABS} />}

      {/* ---------- Basics ---------- */}
      <Group tab="basics">
        <Sub title="When and where">
          {/* On an existing event the name is in the card above the tabs. */}
          {!titleOutside && <label>Title<input name="title" required maxLength={160} defaultValue={event?.title} /></label>}
          <div className="form two">
            <label>Date<input name="starts_on" type="date" required defaultValue={event?.starts_on} /></label>
            <TimeRangeField name="time_text" initial={event?.time_text} />
          </div>
          <div className="form two">
            <label>Venue<input name="place" maxLength={160} placeholder="Venue name" defaultValue={event?.place ?? ""} /></label>
            <label>Address<input name="address" maxLength={240} placeholder="Street, city" defaultValue={event?.address ?? ""} /></label>
          </div>
        </Sub>

        <Sub title="About the event">
          <label>Short summary<textarea name="summary" rows={2} maxLength={400} defaultValue={event?.summary} placeholder="One or two lines under the title." /></label>
          <label>Full description<textarea name="description" rows={5} maxLength={5000} defaultValue={event?.description ?? ""} /></label>
          <label>
            Event type
            <select name="type_id" defaultValue={event?.type_id ?? types[0]?.id ?? ""}>
              {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              <option value="">No type (just the details)</option>
            </select>
            <span className="soft small hint">Picking a type switches on its usual sections. You can change any of them.</span>
          </label>
          <TypeDefaults types={types.map((t) => ({ id: t.id, features: t.features ?? [] }))} fallback={DEFAULT_FEATURES} />
        </Sub>

        <Sub title="Tickets and registration">
          <EntryField name="price" initial={event?.price} />
          <div className="form two">
            <label>Registration page URL<input name="register_url" type="url" placeholder="https://lu.ma/..." defaultValue={event?.register_url ?? ""} /></label>
            <label>
              Where do people register?
              <select name="register_label" defaultValue={registerLabelFor(event?.register_label, event?.register_url)}>
                {REGISTER_SITES.map((s) => <option key={s.label} value={s.value}>{s.label}</option>)}
                {event?.register_label && !REGISTER_SITES.some((s) => s.value === event.register_label) && <option value={event.register_label}>{event.register_label}</option>}
              </select>
              <span className="soft small hint">Sets the button on the event page, like &quot;Register on Luma&quot;.</span>
            </label>
          </div>
          <p className="soft small">What to bring and check-in steps go in Registration, in the Before you go tab.</p>
        </Sub>

        <Sub title="Status and sharing">
          {event && (
            <fieldset className="status-field">
              <legend>Is it still happening?</legend>
              <input type="hidden" name="d_status_field" value="1" />
              <div className="status-choices">
                {[
                  { value: "", label: "Yes, as planned" },
                  { value: "postponed", label: "Postponed" },
                  { value: "cancelled", label: "Cancelled" },
                ].map((o) => (
                  <label key={o.value || "on"} className={`choice status-${o.value || "on"}`}>
                    <input type="radio" name="d_status" value={o.value} defaultChecked={(d.status ?? "") === o.value} /> <span>{o.label}</span>
                  </label>
                ))}
              </div>
              <label className="status-note-field">
                What should people know? <span className="soft small">(optional)</span>
                <input name="d_status_note" maxLength={200} placeholder="Moved to January 15, same place." defaultValue={d.statusNote ?? ""} />
              </label>
            </fieldset>
          )}
          <label className="inline"><input type="checkbox" name="published" defaultChecked={event?.published} /> Published (shows on your public page)</label>
          {org.addons.includes("participant_hub") ? (
            <label className="inline">
              <input type="hidden" name="hub_field" value="1" />
              <input type="checkbox" name="hub_enabled" defaultChecked={event ? event.hub_enabled !== false : true} /> Create participant hub
              <span className="soft small hint">On: people sign in and get the full hub (agenda, schedule, check-in and more). Off: just a public page with the details.</span>
            </label>
          ) : (
            <p className="soft small">This event will be a public landing page. Turn on the Participant hub add-on to let people sign in.</p>
          )}
        </Sub>

        <Sub title="Page order">
          <p className="soft small">The order of the sections on the public event page. Sections with nothing filled in are skipped.</p>
          <PageOrder initial={d.sectionOrder} />
        </Sub>
      </Group>

      {/* ---------- Before you go ---------- */}
      <Group tab="before">
        <Section k="on_the_day" id="on-the-day">
          <RowsField name="d_on_the_day" label="Items" addLabel="Add an item" initial={pairsToText(d.onTheDay)} cols={[{ label: "Title", placeholder: "Bring a jacket" }, { label: "Details", placeholder: "We'll be dining outdoors. See the [menu](https://...).", type: "long" }]} />
          <p className="soft small">To add a link inside the details, write [the words](https://the-link).</p>
        </Section>

        <Section k="registration">
          <label>What to know<textarea name="d_reg_body" rows={2} defaultValue={d.registration?.body} placeholder="Registration is on Luma. Bring your QR code." /></label>
          <RowsField name="d_reg_steps" label="Check-in steps" addLabel="Add a step" initial={listToText(d.registration?.steps)} cols={[{ label: "Step", placeholder: "Show your QR code at the front desk" }]} />
        </Section>

        <details className="page-part he-card" id="getting-here" open={Boolean(d.transit || d.carpool || d.rideshare)}>
          <summary>
            <span className="pp-sum"><b>Getting there</b><span className="soft small">The map, plus tips for transit, carpool and rideshare.</span></span>
            <span className={`pill ${d.transit || d.carpool || d.rideshare ? "" : "soon"}`}>{d.transit || d.carpool || d.rideshare ? "Filled in" : "Optional"}</span>
          </summary>
          <div className="form part-body">
            <input type="hidden" name="d_show_map_field" value="1" />
            <label className="inline"><input type="checkbox" name="d_show_map" defaultChecked={mapOn} /> Show a map of the address on the event page</label>
            <label>Public transit<textarea name="d_transit" rows={2} defaultValue={d.transit} placeholder="Gold Line to Memorial Park, then a 5-minute walk." /></label>
            <label>Carpool<textarea name="d_carpool" rows={2} defaultValue={d.carpool} /></label>
            <label>Rideshare drop-off<textarea name="d_rideshare" rows={2} defaultValue={d.rideshare} /></label>
          </div>
        </details>

        <Section k="parking">
          <RowsField name="d_parking" label="Parking options" addLabel="Add a parking option" initial={parkingToText(d.parking)} cols={[{ label: "Lot name", placeholder: "North parking structure" }, { label: "Price", placeholder: "Free", span: 1 }, { label: "Details", placeholder: "Enter on Main St. Take a ticket.", type: "long" }]} />
          <details className="sub-part">
            <summary><b>Parking maps</b> <span className="soft small">Optional pictures of the lots</span></summary>
            <label>Parking in one line<textarea name="p_parking_intro" rows={2} defaultValue={P.parking_intro} /></label>
            <GroupsField
              name="p_parking_maps"
              label="Maps"
              hint="One card per map. Each map has its lots, and an optional note under it."
              initial={P.parking_maps}
              groupName="Map"
              head={[{ label: "Tab name", placeholder: "On site · 75 spots" }, { label: "Map picture link", placeholder: "/events/my-event/map.jpg", type: "url" }, { label: "Larger picture link (optional)", placeholder: "/events/my-event/map-large.jpg", type: "url", span: 3 }]}
              row={{ name: "Lot", cols: [{ label: "Letter", placeholder: "A", span: 1 }, { label: "Lot name", placeholder: "North lot" }, { label: "Details", placeholder: "Free after 6 PM", span: 2 }, { label: "Walk time", placeholder: "2 min walk", span: 1 }] }}
              note={{ label: "Note under the map", placeholder: "Carpool if you can. Spots fill by 9 AM." }}
            />
          </details>
        </Section>
      </Group>

      {/* The agenda (The day) and Speakers (People) share one speaker list. */}
      <AgendaProvider initial={d.sessions ?? []} initialSpeakers={d.speakers ?? []} speakerKinds={SPEAKER_KINDS}>
      {/* ---------- The day ---------- */}
      <Group tab="day">
          <Section k="agenda" id="agenda">
            <TagsField
              name="d_session_kinds"
              label="Agenda types"
              initial={d.sessionKinds ?? DEFAULT_SESSION_KINDS}
              placeholder="workshop"
              addLabel="Add a type"
              hint="The choices for each item's Type. Attendees can filter the agenda by them."
            />
            <AgendaEditor kinds={d.sessionKinds ?? DEFAULT_SESSION_KINDS} />
          </Section>

        <Section k="food" id="food">
          <label>What&apos;s included<input name="d_food_included" defaultValue={d.food?.included} placeholder="Lunch and snacks are free for everyone." /></label>
          <RowsField name="d_meals" label="Meals" addLabel="Add a meal" initial={mealsToText(d.food?.meals)} cols={[{ label: "Time", placeholder: "12:30 PM", span: 1 }, { label: "Meal", placeholder: "Lunch" }, { label: "Details", placeholder: "Tacos, with vegetarian options", type: "long" }]} />
        </Section>

        <Part title="Worship" help="A worship time and the song list." filled={Boolean(P.songs)} icon="heart" tint="t-people">
          <div className="form two"><I k="worship_time" label="Time" ph="9:15 AM" /><I k="worship_body" label="Note" /></div>
          <R k="songs" label="Songs" add="Add a song" cols={[{ label: "Song", placeholder: "Way Maker" }, { label: "Artist", placeholder: "Sinach" }, { label: "Link", placeholder: "https://...", type: "url", span: 3 }]} />
        </Part>

        <Section k="activity_forms" id="activities">
          <p className="soft small">Sign-up forms like a potluck dish list, a gift exchange or a carpool sheet. Make the form in Google Forms or Tally, then paste its link.</p>
          <RowsField name="d_activities" label="Forms" addLabel="Add a form" initial={activitiesToText(d.activities)} cols={[{ label: "Title", placeholder: "Potluck dish sign-up" }, { label: "Form link", placeholder: "https://forms.gle/...", type: "url" }, { label: "Short note", placeholder: "Bring enough for 6 people", span: 3 }]} />
        </Section>

        <Section k="perks">
          <RowsField name="d_perks" label="Perks" addLabel="Add a perk" initial={pairsToText(d.perks)} cols={[{ label: "Perk", placeholder: "Free T-shirt" }, { label: "Details", placeholder: "Pick it up at check-in", type: "long" }]} />
        </Section>
      </Group>

      {/* ---------- Hackathon: its switch, then its parts while it is on ---------- */}
      <Group tab="hackathon">
        <Section k="hackathon" />
        <p className="soft small hack-off-note">Switch Hackathon on to add tracks, rules, demos, judging and mentors.</p>
        <Part title="Theme and tracks" help="The theme, team size, tracks and what a strong solution looks like." filled={Boolean(h?.tracks?.length || h?.theme)} icon="laptop" tint="t-html">
          <div className="form two">
            <label>Theme<input name="d_hack_theme" defaultValue={h?.theme} /></label>
            <label>Team size<input name="d_hack_team" defaultValue={h?.teamSize} placeholder="2 to 5 people" /></label>
          </div>
          <T k="track_intro" label="Intro above the tracks" rows={2} />
          <RowsField name="d_tracks" label="Tracks" addLabel="Add a track" initial={tracksToText(h?.tracks)} cols={[{ label: "Track name", placeholder: "Church operations" }, { label: "Short label", placeholder: "Ops", span: 1 }, { label: "What teams build", placeholder: "Tools that save church staff time", type: "long" }, { label: "Link to the brief", placeholder: "https://...", type: "url", span: 3 }]} />
          <div className="form two"><I k="good_title" label="What good looks like: heading" ph="What good looks like" /><I k="good_note" label="Note" /></div>
          <R k="good" label="Marks of a strong solution" add="Add a mark" cols={[{ label: "Title", placeholder: "Solves a real problem" }, { label: "Short explanation", placeholder: "Someone at a church asked for it", type: "long" }]} />
        </Part>

        <Part title="How teams build" help="The phases of the day and tips for teams." filled={Boolean(P.phases)} icon="grid" tint="t-cards">
          <div className="form two"><I k="process_title" label="Title" ph="How we build" /><I k="process_eyebrow" label="Small heading" ph="The Create Cycle" /></div>
          <T k="process_body" label="Intro" rows={2} />
          <GroupsField
            name="p_phases"
            label="Phases"
            hint="One card per phase, in order. Each phase has its steps."
            initial={P.phases}
            groupName="Phase"
            head={[{ label: "Phase name", placeholder: "Discover", span: 1 }, { label: "Time", placeholder: "10:30 to 11:00", span: 1 }, { label: "One line about it", placeholder: "Find the real problem", span: 3 }]}
            words={{ label: "Key words (separate with commas)", placeholder: "Listen, Ask, Notice" }}
            row={{ name: "Step", cols: [{ label: "Step", placeholder: "Interview", span: 1 }, { label: "What it means", placeholder: "Talk to someone who has the problem" }] }}
          />
          <div className="form two"><I k="template_label" label="Template heading" /><I k="template_text" label="Template" /></div>
          <R k="team_tips" label="Team tips" add="Add a tip" cols={[{ label: "Tip", placeholder: "Pick a scribe" }, { label: "Why", placeholder: "Someone keeps notes for the demo", type: "long" }]} />
        </Part>

        <Part title="Rules" help="Build rules, shown as a checklist." filled={Boolean(P.rules2 || h?.rules?.length)} icon="shield" tint="t-text">
          <R k="rules2" label="Rules" add="Add a rule" cols={[{ label: "Rule", placeholder: "Start from scratch" }, { label: "Short explanation", placeholder: "Ideas are fine; code is written today" }, { label: "Highlight", type: "check", checkValue: "key" }]} />
          <T k="rules_note" label="Note under the rules" rows={2} />
          <p className="soft small">The hub lists the rule names; the page shows them with their explanations.</p>
        </Part>

        <Part title="Submitting and demos" help="What to submit, the submission link, and how demos run." filled={Boolean(P.demo_steps || P.submit_items || h?.submissionUrl)} icon="play" tint="t-events">
          <div className="form two">
            <label>Submission link<input name="d_submission_url" defaultValue={h?.submissionUrl} placeholder="https://devpost.com/..." /></label>
            <label>Resources link<input name="d_resources_url" defaultValue={h?.resourcesUrl} /></label>
          </div>
          <div className="form two"><I k="submit_title" label="Submit heading" /><I k="submit_body" label="Submit note" /></div>
          <L k="submit_items" label="What to submit" add="Add an item" ph="A 2-minute demo video" />
          <div className="form two"><I k="demo_title" label="Demo heading" /><I k="demo_body" label="Demo intro" /></div>
          <R k="demo_steps" label="Demo steps" add="Add a step" cols={[{ label: "Time", placeholder: "0:00 to 0:30", span: 1 }, { label: "Step", placeholder: "The problem" }, { label: "What to show", placeholder: "Who it helps and why", span: 2 }, { label: "Highlight", type: "check", checkValue: "key" }]} />
          <L k="demo_tips" label="Demo tips" add="Add a tip" ph="Show it working, don't describe it" />
        </Part>

        <Part title="Judging and honors" help="How projects are scored, the honors and prizes." filled={Boolean(P.criteria || P.honors || h?.judging?.length)} icon="check" tint="t-hero">
          <T k="judging_body" label="How scoring works" rows={2} />
          <R k="criteria" label="Criteria" add="Add a criterion" cols={[{ label: "Criterion", placeholder: "Impact" }, { label: "The question", placeholder: "Does it help a real person?" }, { label: "Scores a 5 when", placeholder: "A church could use it next week", span: 3 }]} />
          <R k="honors" label="Honors" add="Add an honor" cols={[{ label: "Label", placeholder: "Top honor", span: 1 }, { label: "Honor name", placeholder: "Kingdom Impact" }, { label: "What it means", placeholder: "The project most likely to serve the church", type: "long" }]} />
          <I k="prize" label="Prizes" />
          <p className="soft small">The hub lists each criterion and its question.</p>
        </Part>

        <Part title="Mentors and judges" help="Picked from your members. They're listed on the event page." filled={Boolean(P.people)} icon="users" tint="t-people">
          <PeoplePicker name="p_people" members={members} initial={P.people} />
          <I k="people_title" label="Heading on the page" ph="Mentors and judges" />
          <L k="people_points" label="What mentors do" add="Add a point" ph="Help teams get unstuck" />
        </Part>

        <Part title="Video and custom HTML" help="A video (YouTube, Vimeo or Loom) and your own HTML, like an embed or a styled block." filled={Boolean(P.hack_video || P.hack_html)} icon="play" tint="t-html">
          <I k="hack_media_title" label="Heading" ph="Watch the kickoff" />
          <I k="hack_video" label="Video link" ph="https://www.youtube.com/watch?v=..." />
          <label>
            Custom HTML
            <textarea name="p_hack_html" rows={8} className="mono" defaultValue={P.hack_html} placeholder="<div>...</div>" />
            <span className="soft small hint">Scripts are removed for safety. Embeds work from YouTube, Vimeo, Google (Maps, Forms, Calendar), Luma, Spotify, Loom, Typeform and Tally.</span>
          </label>
        </Part>

        <Part title="Quick links" help="Big tiles under the banner, like Parking or Submit." filled={Boolean(P.quick_links)} icon="external" tint="t-links">
          <R k="quick_links" label="Quick links" add="Add a quick link" hint="A link can be a section of this page, like #parking or #day." cols={[{ label: "Title", placeholder: "Parking" }, { label: "Short note", placeholder: "Where to park and walk in" }, { label: "Link or #section", placeholder: "#parking", span: 3 }]} />
        </Part>
      </Group>

      {/* ---------- People ---------- */}
      <Group tab="people">
        <Sub title="People">
        <div className="ed-field">
          <b>Hosted by</b>
          {team.length === 0 ? (
            <p className="soft small">No one on your team yet. Tick Community Admin or Lead in Members &amp; Roles.</p>
          ) : (
            <div className="chip-picks">
              {team.map((p) => (
                <label key={p.id} className="chip-pick">
                  <input type="checkbox" name="d_hosts" value={p.id} defaultChecked={(d.hosts ?? []).some((x) => x.id === p.id)} />
                  <span>{p.name} <span className="soft small">{p.role}</span></span>
                </label>
              ))}
            </div>
          )}
        </div>
        <Section k="speakers" id="speakers">
          <SpeakersEditor members={members} />
        </Section>
        </Sub>

        <Sub title="Hosted by the community">
        <RowsField name="d_partners" label="Brought to you by" hint={`${org.name} is always listed first. Add any other organizations.`} addLabel="Add an organization" initial={partnersToText(d.partners)} cols={[{ label: "Organization", placeholder: "Baptize The World" }, { label: "Website", placeholder: "https://example.org", type: "url" }]} />
        <I k="host_about" label="About the host (page footer)" ph="FaithTech LA gathers Christians who build with technology." />
        <Part title="Partner spotlight" help="A banner about a partner, with a few numbers." filled={Boolean(P.spot_title)} icon="heart" tint="t-donate">
          <div className="form two"><I k="spot_eyebrow" label="Small heading" /><I k="spot_title" label="Title" ph="Meet our partner" /></div>
          <T k="spot_body" label="What they do" rows={2} />
          <R k="spot_stats" label="Numbers" add="Add a number" cols={[{ label: "Number", placeholder: "17,910", span: 1 }, { label: "What it counts", placeholder: "baptisms" }]} />
          <div className="form two"><I k="spot_highlight" label="Highlight" /><I k="spot_note" label="Source note" /></div>
        </Part>
        </Sub>
      </Group>
      </AgendaProvider>

      {/* ---------- After ---------- */}
      <Group tab="after">
        <Part title="After-event survey" help="Opens on the day of the event. Answers show under Reporting." filled={Boolean(d.surveyQuestions?.length || d.survey?.url)} icon="message" tint="t-cards">
          <RowsField
            name="d_survey_questions"
            label="Questions"
            hint="Choices are only for Pick one and Pick any; separate them with commas."
            addLabel="Add a question"
            initial={d.surveyQuestions ? surveyToText(d.surveyQuestions) : event ? "" : STARTER_SURVEY}
            cols={[
              { label: "Question", placeholder: "What was most meaningful to you?", span: 3 },
              { label: "Answer type", type: "select", options: [{ value: "text", label: "Written answer" }, { value: "rating", label: "1 to 5 stars" }, { value: "choice", label: "Pick one" }, { value: "multi", label: "Pick any" }] },
              { label: "Choices", placeholder: "Yes, Maybe, No" },
              { label: "Required", type: "check", checkValue: "required" },
            ]}
          />
          <label>
            Or use an outside survey link instead
            <input name="d_survey_url" defaultValue={d.survey?.url} placeholder="https://forms.gle/..." />
            <span className="soft small hint">Only used when there are no questions above.</span>
          </label>
          <div className="form two">
            <label>Button text<input name="d_survey_label" defaultValue={d.survey?.label} placeholder="Share your feedback" /></label>
            <label>Short note<input name="d_survey_note" defaultValue={d.survey?.note} placeholder="Takes two minutes." /></label>
          </div>
        </Part>

        <Part title="Slides" help="Pictures of the slides, shown in a viewer on the page." filled={Boolean(P.slides)} icon="slides" tint="t-events">
          <R k="slides" label="Slides, in order" add="Add a slide" cols={[{ label: "Title", placeholder: "Welcome" }, { label: "Picture link", placeholder: "/events/my-event/slide-1.jpg", type: "url" }, { label: "Section", placeholder: "Opening", span: 1 }]} />
        </Part>

        <Part title="Links and resources" help="Files and links. Tick Team only to keep one to your team." filled={Boolean(d.artifacts?.length)} icon="external" tint="t-links">
          <RowsField name="d_artifacts" label="Links" addLabel="Add a link" initial={artifactsToText(d.artifacts)} cols={[{ label: "Title", placeholder: "Opening slides" }, { label: "Link", placeholder: "https://docs.google.com/...", type: "url" }, { label: "Short description", placeholder: "From the welcome talk", span: 2 }, { label: "Team only", type: "check", checkValue: "team" }]} />
        </Part>

        <Part title="Giving and what comes next" help="A giving appeal with gift levels, and upcoming events." filled={Boolean(P.give_levels || P.next || P.give_url)} icon="gift" tint="t-donate">
          <div className="form two"><I k="give_eyebrow" label="Small heading" /><I k="give_title" label="Title" /></div>
          <I k="give_body" label="Note" />
          <I k="give_url" label="Give link" ph="https://..." />
          <R k="give_levels" label="Gift levels" add="Add a level" cols={[{ label: "Amount", placeholder: "$50", span: 1 }, { label: "What it pays for", placeholder: "Lunch for five builders", type: "long" }]} />
          <R k="next" label="Coming up next" add="Add an event" cols={[{ label: "Label", placeholder: "Next month", span: 1 }, { label: "Title", placeholder: "Build night" }, { label: "Date and place", placeholder: "Jan 15 · Pasadena" }, { label: "Link", placeholder: "https://...", type: "url", span: 3 }]} />
        </Part>
      </Group>

      {/* ---------- Hub only ---------- */}
      <Group tab="hub">
        <Part title="Wi-Fi" help="The network and password, shown to signed-in attendees." filled={Boolean(d.wifi?.network)} icon="settings" tint="t-text">
          <div className="form two">
            <label>Wi-Fi network<input name="d_wifi_network" defaultValue={d.wifi?.network} /></label>
            <label>Wi-Fi password<input name="d_wifi_password" defaultValue={d.wifi?.password} /></label>
          </div>
          <label>Wi-Fi note<input name="d_wifi_note" defaultValue={d.wifi?.note} placeholder="Ask a volunteer if it doesn't connect." /></label>
        </Part>
        <Section k="announcements">
          <p className="soft small">Post updates on this event&apos;s <strong>Announcements</strong> tab{event ? "" : " once the event is saved"}.</p>
        </Section>
        <Section k="connect_cards">
          <p className="soft small">Nothing to fill in. Each attendee picks what to share on their QR card in their hub profile.</p>
        </Section>
      </Group>

      <div className="row sticky-save">
        {event ? <AutoSave formId="event-form" /> : <button className="btn">Create event</button>}
        <Link href={`/${org.slug}/admin`} className="btn ghost">Back to events</Link>
      </div>
    </form>
  );
}
