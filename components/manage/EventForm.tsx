import Link from "next/link";
import { saveEvent } from "@/app/manage/actions";
import SectionCard from "./SectionCard";
import AutoSave from "./AutoSave";
import PeoplePicker, { type Member } from "./PeoplePicker";
import type { AnyIcon } from "@/components/Icon";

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

type Type = { id: string; name: string; features: FeatureKey[] };
/** Someone on the organization's team (admin or organizer) who can host an event. */
export type TeamPerson = { id: string; name: string; role: string };

// The add/edit event form. Details (date, time, place) are always on top. Below, each section
// has a switch with its settings right underneath, shown only while the switch is on.
// Plain CSS (:has) does the showing and hiding, so it works without JavaScript.

export default function EventForm({ org, types, event, team = [], members = [], detailsOutside = false }: { org: Org; types: Type[]; event?: EventRow; team?: TeamPerson[]; members?: Member[]; detailsOutside?: boolean }) {
  const d: EventDetails = event?.details ?? {};
  const h = d.hackathon;
  // Switched on: what this event saved, else what its type usually has.
  const typeOf = (id?: string | null) => types.find((t) => t.id === id);
  const startType = typeOf(event?.type_id ?? types[0]?.id);
  const onNow: FeatureKey[] = event?.features ?? startType?.features ?? DEFAULT_FEATURES;
  const feature = (k: FeatureKey) => FEATURES.find((f) => f.key === k)!;
  const mapOn = d.showMap !== false;

  /** One section: a card with its switch; Edit opens its settings. */
  const publicNow = d.publicSections ?? DEFAULT_PUBLIC;
  const PM = pageText(d.page);
  const PublicTick = ({ k }: { k: FeatureKey }) => (
    <label className="inline public-tick">
      <input type="checkbox" name="public_sections" value={k} defaultChecked={publicNow.includes(k)} /> Show on the public event page
      <span className="soft small hint">Off: only people in the attendee hub see it.</span>
    </label>
  );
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

  return (
    <form action={saveEvent} id="event-form" className="form event-form" {...(event ? {} : { "data-warn-unsaved": true })}>
      <input type="hidden" name="org_slug" value={org.slug} />
      <input type="hidden" name="org_id" value={org.id} />
      {event && <input type="hidden" name="event_id" value={event.id} />}
      {/* Location is always on: every event has a date, time and place. */}
      <input type="hidden" name="features" value="location" />
      <input type="hidden" name="public_sections_field" value="1" />

      {/* When editing, the title, date, time and place are in the Details card at the top of the page (same form). */}
      <fieldset className="block" id={detailsOutside ? "about" : "basics"}>
        <legend className="h3">{detailsOutside ? "About the event" : "Details"}</legend>
        {!detailsOutside && (
          <>
            <label>Title<input name="title" required maxLength={160} defaultValue={event?.title} /></label>
            <div className="form two">
              <label>Date<input name="starts_on" type="date" required defaultValue={event?.starts_on} /></label>
              <TimeRangeField name="time_text" initial={event?.time_text} />
            </div>
            <label>Venue<input name="place" maxLength={160} placeholder="Venue name" defaultValue={event?.place} /></label>
            <label>Address<input name="address" maxLength={240} placeholder="Street, city" defaultValue={event?.address ?? ""} /></label>
            <EntryField name="price" initial={event?.price} />
          </>
        )}

        <div className="sec">
          <input type="hidden" name="d_show_map_field" value="1" />
          <label className="section-toggle">
            <span className="switch">
              <input type="checkbox" role="switch" name="d_show_map" defaultChecked={mapOn} />
              <span aria-hidden="true" />
            </span>
            <span><b>Show map</b><br /><span className="soft small">A map of the address on the event page, with an Open in Google Maps button.</span></span>
          </label>
          <div className="sec-body">
            {event?.address ? (
              <iframe
                className="map"
                title={`Map of ${event.place || event.address}`}
                loading="lazy"
                src={`https://www.google.com/maps?q=${encodeURIComponent([event.place, event.address].filter(Boolean).join(", "))}&output=embed`}
              />
            ) : (
              <p className="soft small">Add an address and save to see the map here.</p>
            )}
            {event?.address && <p className="soft small">If you change the address, save to update the map.</p>}
          </div>
        </div>

        <details className="getting-here" id="getting-here" open={Boolean(d.transit || d.carpool || d.rideshare)}>
          <summary><b>How to get there</b> <span className="soft small">Optional tips for transit, carpool and rideshare</span></summary>
          <label>Public transit<textarea name="d_transit" rows={2} defaultValue={d.transit} /></label>
          <label>Carpool<textarea name="d_carpool" rows={2} defaultValue={d.carpool} /></label>
          <label>Rideshare drop-off<textarea name="d_rideshare" rows={2} defaultValue={d.rideshare} /></label>
        </details>

        <label>Short summary<textarea name="summary" rows={2} maxLength={400} defaultValue={event?.summary} /></label>
        <label>Full description<textarea name="description" rows={5} maxLength={5000} defaultValue={event?.description ?? ""} /></label>
        <label>Registration link<input name="register_url" placeholder="https://lu.ma/..." defaultValue={event?.register_url ?? ""} /></label>
        <label>
          Event type
          <select name="type_id" defaultValue={event?.type_id ?? types[0]?.id ?? ""}>
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            <option value="">No type (just the details)</option>
          </select>
          <span className="soft small hint">Picking a type switches on its usual sections below. You can change any of them.</span>
        </label>
        <label className="inline"><input type="checkbox" name="published" defaultChecked={event?.published} /> Published (shows on your public page)</label>
        {org.addons.includes("participant_hub") ? (
          <label className="inline">
            <input type="hidden" name="hub_field" value="1" />
            <input type="checkbox" name="hub_enabled" defaultChecked={event ? event.hub_enabled !== false : true} /> Create participant hub
            <span className="soft small hint">On: people sign in, add this event to their upcoming events, and get the full hub (agenda, schedule, check-in and more). Off: just a public landing page with the details.</span>
          </label>
        ) : (
          <p className="soft small">This event will be a public landing page. Turn on the Participant hub add-on to let people sign in and add it to their upcoming events.</p>
        )}
      </fieldset>

      <fieldset className="block" id="sections">
        <legend className="h3">Sections</legend>
        <p className="soft small">Switch on what this event needs. It shows in the attendee hub and on the public event page right away, and Edit opens its details. Changes save by themselves.</p>
        <input type="hidden" name="features_field" value="1" />
        <TypeDefaults types={types.map((t) => ({ id: t.id, features: t.features ?? [] }))} fallback={DEFAULT_FEATURES} />

        <Section k="on_the_day" id="on-the-day">
            <RowsField name="d_on_the_day" label="Items" addLabel="Add an item" initial={pairsToText(d.onTheDay)} cols={[{ label: "Title", placeholder: "Bring a jacket" }, { label: "Details", placeholder: "We'll be dining outdoors. See the [menu](https://...).", type: "long" }]} />
            <p className="soft small">To add a link inside the details, write [the words](https://the-link).</p>
            <details>
              <summary className="small">Wi-Fi (shows in the hub only)</summary>
              <div className="form two">
                <label>Wi-Fi network<input name="d_wifi_network" defaultValue={d.wifi?.network} /></label>
                <label>Wi-Fi password<input name="d_wifi_password" defaultValue={d.wifi?.password} /></label>
              </div>
              <label>Wi-Fi note<input name="d_wifi_note" defaultValue={d.wifi?.note} placeholder="Ask a volunteer if it doesn't connect." /></label>
            </details>
        </Section>

        <Section k="registration">
          <label>What to know<textarea name="d_reg_body" rows={2} defaultValue={d.registration?.body} /></label>
          <RowsField name="d_reg_steps" label="Check-in steps" addLabel="Add a step" initial={listToText(d.registration?.steps)} cols={[{ label: "Step", placeholder: "Show your QR code at the front desk" }]} />
        </Section>

        <Section k="parking">
          <RowsField name="d_parking" label="Parking options" addLabel="Add a parking option" initial={parkingToText(d.parking)} cols={[{ label: "Lot name", placeholder: "North parking structure" }, { label: "Price", placeholder: "Free", span: 1 }, { label: "Details", placeholder: "Enter on Main St. Take a ticket.", type: "long" }]} />
                <details className="page-part"><summary><b>Parking maps</b><span className={`pill ${Boolean(PM.parking_maps) ? "" : "soon"}`}>{Boolean(PM.parking_maps) ? "Filled in" : "Empty"}</span></summary>
                  <label>Parking in one line<textarea name="p_parking_intro" rows={2} defaultValue={PM.parking_intro} /></label>
                  <GroupsField
                    name="p_parking_maps"
                    label="Maps"
                    hint="One card per map. Each map has its lots, and an optional note under it."
                    initial={PM.parking_maps}
                    groupName="Map"
                    head={[{ label: "Tab name", placeholder: "On site · 75 spots" }, { label: "Map picture link", placeholder: "/events/my-event/map.jpg", type: "url" }, { label: "Larger picture link (optional)", placeholder: "/events/my-event/map-large.jpg", type: "url", span: 3 }]}
                    row={{ name: "Lot", cols: [{ label: "Letter", placeholder: "A", span: 1 }, { label: "Lot name", placeholder: "North lot" }, { label: "Details", placeholder: "Free after 6 PM", span: 2 }, { label: "Walk time", placeholder: "2 min walk", span: 1 }] }}
                    note={{ label: "Note under the map", placeholder: "Carpool if you can. Spots fill by 9 AM." }}
                  />
                </details>
        </Section>


        <Section k="food" id="food">
          <label>What&apos;s included<input name="d_food_included" defaultValue={d.food?.included} placeholder="Lunch and snacks are free for everyone." /></label>
          <RowsField name="d_meals" label="Meals" addLabel="Add a meal" initial={mealsToText(d.food?.meals)} cols={[{ label: "Time", placeholder: "12:30 PM", span: 1 }, { label: "Meal", placeholder: "Lunch" }, { label: "Details", placeholder: "Tacos, with vegetarian options", type: "long" }]} />
        </Section>

        <Section k="hackathon">
          <div className="form two">
            <label>Theme<input name="d_hack_theme" defaultValue={h?.theme} /></label>
            <label>Team size<input name="d_hack_team" defaultValue={h?.teamSize} placeholder="2 to 5 people" /></label>
          </div>
          <RowsField name="d_tracks" label="Tracks" addLabel="Add a track" initial={tracksToText(h?.tracks)} cols={[{ label: "Track name", placeholder: "Church operations" }, { label: "Short label", placeholder: "Ops", span: 1 }, { label: "What teams build", placeholder: "Tools that save church staff time", type: "long" }, { label: "Link to the brief", placeholder: "https://...", type: "url", span: 3 }]} />
          <RowsField name="d_rules" label="Rules" addLabel="Add a rule" initial={listToText(h?.rules)} cols={[{ label: "Rule", placeholder: "All code is written during the event" }]} />
          <RowsField name="d_judging" label="Judging" addLabel="Add a judging point" initial={listToText(h?.judging)} cols={[{ label: "Judging point", placeholder: "Impact on the community" }]} />
          <div className="form two">
            <label>Submission link<input name="d_submission_url" defaultValue={h?.submissionUrl} placeholder="https://devpost.com/..." /></label>
            <label>Resources link<input name="d_resources_url" defaultValue={h?.resourcesUrl} /></label>
          </div>
          <div className="hack-details">
            <p className="label">Hackathon details</p>
            <p className="soft small">Extra parts for the hackathon event page. Leave a part empty to hide it.</p>
          {(() => {
            const P = pageText(d.page);
            const T = ({ k, label, rows = 4, ph }: { k: string; label: string; rows?: number; ph?: string }) => (
              <label>{label}<textarea name={`p_${k}`} rows={rows} defaultValue={P[k]} placeholder={ph} /></label>
            );
            const R = ({ k, label, add, cols, hint }: { k: string; label: string; add: string; cols: React.ComponentProps<typeof RowsField>["cols"]; hint?: string }) => (
              <RowsField name={`p_${k}`} label={label} addLabel={add} initial={P[k]} cols={cols} hint={hint} />
            );
            const L = ({ k, label, add, ph }: { k: string; label: string; add: string; ph: string }) => <R k={k} label={label} add={add} cols={[{ label, placeholder: ph }]} />;
            const I = ({ k, label, ph }: { k: string; label: string; ph?: string }) => <label>{label}<input name={`p_${k}`} defaultValue={P[k]} placeholder={ph} /></label>;
            return (
              <>
                <details className="page-part"><summary><b>Quick links</b><span className={`pill ${Boolean(P.quick_links) ? "" : "soon"}`}>{Boolean(P.quick_links) ? "Filled in" : "Empty"}</span></summary>
                  <R k="quick_links" label="Quick links" add="Add a quick link" hint="A link can be a section of this page, like #parking or #agenda." cols={[{ label: "Title", placeholder: "Parking" }, { label: "Short note", placeholder: "Where to park and walk in" }, { label: "Link or #section", placeholder: "#parking", span: 3 }]} />
                  <I k="host_about" label="About the host (page footer)" />
                </details>
                <details className="page-part"><summary><b>Partner spotlight</b><span className={`pill ${Boolean(P.spot_title) ? "" : "soon"}`}>{Boolean(P.spot_title) ? "Filled in" : "Empty"}</span></summary>
                  <div className="form two"><I k="spot_eyebrow" label="Small heading" /><I k="spot_title" label="Title" ph="Meet our partner" /></div>
                  <T k="spot_body" label="What they do" rows={2} />
                  <R k="spot_stats" label="Numbers" add="Add a number" cols={[{ label: "Number", placeholder: "17,910", span: 1 }, { label: "What it counts", placeholder: "baptisms" }]} />
                  <div className="form two"><I k="spot_highlight" label="Highlight" /><I k="spot_note" label="Source note" /></div>
                </details>
                <details className="page-part"><summary><b>Tracks: intro and what good looks like</b><span className={`pill ${Boolean(P.track_intro || P.good) ? "" : "soon"}`}>{Boolean(P.track_intro || P.good) ? "Filled in" : "Empty"}</span></summary>
                  <T k="track_intro" label="Intro above the tracks" rows={2} />
                  <div className="form two"><I k="good_title" label="Heading" ph="What good looks like" /><I k="good_note" label="Note" /></div>
                  <R k="good" label="Marks of a strong solution" add="Add a mark" cols={[{ label: "Title", placeholder: "Solves a real problem" }, { label: "Short explanation", placeholder: "Someone at a church asked for it", type: "long" }]} />
                </details>
                <details className="page-part"><summary><b>How teams build</b><span className={`pill ${Boolean(P.phases) ? "" : "soon"}`}>{Boolean(P.phases) ? "Filled in" : "Empty"}</span></summary>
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
                </details>
                <details className="page-part"><summary><b>Build rules</b><span className={`pill ${Boolean(P.rules2) ? "" : "soon"}`}>{Boolean(P.rules2) ? "Filled in" : "Empty"}</span></summary>
                  <R k="rules2" label="Rules" add="Add a rule" cols={[{ label: "Rule", placeholder: "Start from scratch" }, { label: "Short explanation", placeholder: "Ideas are fine; code is written today" }, { label: "Highlight", type: "check", checkValue: "key" }]} />
                  <T k="rules_note" label="Note under the rules" rows={2} />
                </details>
                <details className="page-part"><summary><b>Submitting and demos</b><span className={`pill ${Boolean(P.demo_steps || P.submit_items) ? "" : "soon"}`}>{Boolean(P.demo_steps || P.submit_items) ? "Filled in" : "Empty"}</span></summary>
                  <div className="form two"><I k="submit_title" label="Submit heading" /><I k="submit_body" label="Submit note" /></div>
                  <L k="submit_items" label="What to submit" add="Add an item" ph="A 2-minute demo video" />
                  <div className="form two"><I k="demo_title" label="Demo heading" /><I k="demo_body" label="Demo intro" /></div>
                  <R k="demo_steps" label="Demo steps" add="Add a step" cols={[{ label: "Time", placeholder: "0:00 to 0:30", span: 1 }, { label: "Step", placeholder: "The problem" }, { label: "What to show", placeholder: "Who it helps and why", span: 2 }, { label: "Highlight", type: "check", checkValue: "key" }]} />
                  <L k="demo_tips" label="Demo tips" add="Add a tip" ph="Show it working, don't describe it" />
                </details>
                <details className="page-part"><summary><b>Judging, honors and mentors</b><span className={`pill ${Boolean(P.criteria || P.honors) ? "" : "soon"}`}>{Boolean(P.criteria || P.honors) ? "Filled in" : "Empty"}</span></summary>
                  <T k="judging_body" label="How scoring works" rows={2} />
                  <R k="criteria" label="Criteria" add="Add a criterion" cols={[{ label: "Criterion", placeholder: "Impact" }, { label: "The question", placeholder: "Does it help a real person?" }, { label: "Scores a 5 when", placeholder: "A church could use it next week", span: 3 }]} />
                  <R k="honors" label="Honors" add="Add an honor" cols={[{ label: "Label", placeholder: "Top honor", span: 1 }, { label: "Honor name", placeholder: "Kingdom Impact" }, { label: "What it means", placeholder: "The project most likely to serve the church", type: "long" }]} />
                  <I k="prize" label="Prizes" />
                  <I k="people_title" label="Mentors heading" ph="Mentors and judges" />
                  <L k="people_points" label="What mentors do" add="Add a point" ph="Help teams get unstuck" />
                  <PeoplePicker name="p_people" members={members} initial={P.people} />
                </details>
                <details className="page-part"><summary><b>Worship</b><span className={`pill ${Boolean(P.songs) ? "" : "soon"}`}>{Boolean(P.songs) ? "Filled in" : "Empty"}</span></summary>
                  <div className="form two"><I k="worship_time" label="Time" ph="9:15 AM" /><I k="worship_body" label="Note" /></div>
                  <R k="songs" label="Songs" add="Add a song" cols={[{ label: "Song", placeholder: "Way Maker" }, { label: "Artist", placeholder: "Sinach" }, { label: "Link", placeholder: "https://...", type: "url", span: 3 }]} />
                </details>
                <details className="page-part"><summary><b>Slides</b><span className={`pill ${Boolean(P.slides) ? "" : "soon"}`}>{Boolean(P.slides) ? "Filled in" : "Empty"}</span></summary>
                  <R k="slides" label="Slides, in order" add="Add a slide" cols={[{ label: "Title", placeholder: "Welcome" }, { label: "Picture link", placeholder: "/events/my-event/slide-1.jpg", type: "url" }, { label: "Section", placeholder: "Opening", span: 1 }]} />
                </details>
                <details className="page-part"><summary><b>Giving and what comes next</b><span className={`pill ${Boolean(P.give_levels || P.next) ? "" : "soon"}`}>{Boolean(P.give_levels || P.next) ? "Filled in" : "Empty"}</span></summary>
                  <div className="form two"><I k="give_eyebrow" label="Small heading" /><I k="give_title" label="Title" /></div>
                  <I k="give_body" label="Note" />
                  <I k="give_url" label="Give link" ph="https://..." />
                  <R k="give_levels" label="Gift levels" add="Add a level" cols={[{ label: "Amount", placeholder: "$50", span: 1 }, { label: "What it pays for", placeholder: "Lunch for five builders", type: "long" }]} />
                  <R k="next" label="Coming up next" add="Add an event" cols={[{ label: "Label", placeholder: "Next month", span: 1 }, { label: "Title", placeholder: "Build night" }, { label: "Date and place", placeholder: "Jan 15 · Pasadena" }, { label: "Link", placeholder: "https://...", type: "url", span: 3 }]} />
                </details>
              </>
            );
          })()}
          </div>
        </Section>

        <Section k="perks">
          <RowsField name="d_perks" label="Perks" addLabel="Add a perk" initial={pairsToText(d.perks)} cols={[{ label: "Perk", placeholder: "Free T-shirt" }, { label: "Details", placeholder: "Pick it up at check-in", type: "long" }]} />
        </Section>


        <Section k="activity_forms" id="activities">
          <p className="soft small">Sign-up forms attendees fill in, like a potluck dish list, a gift exchange or a carpool sheet. Make the form in Google Forms, Tally or similar, then paste its link here.</p>
          <RowsField name="d_activities" label="Forms" addLabel="Add a form" initial={activitiesToText(d.activities)} cols={[{ label: "Title", placeholder: "Potluck dish sign-up" }, { label: "Form link", placeholder: "https://forms.gle/...", type: "url" }, { label: "Short note", placeholder: "Bring enough for 6 people", span: 3 }]} />
        </Section>

        <Section k="announcements">
          <p className="soft small">Post updates on this event&apos;s <strong>Announcements</strong> tab{event ? "" : " once the event is saved"}.</p>
        </Section>

        <Section k="connect_cards">
          <p className="soft small">Nothing to fill in. Each attendee picks what to share on their QR card in their hub profile.</p>
        </Section>
      </fieldset>

      <fieldset className="block" id="agenda-block">
        <legend className="h3">Agenda and speakers</legend>
        <p className="soft small">The schedule for the day and who is speaking. Switch the agenda on to show it on the event page and in the attendee hub.</p>
        {/* Agenda and Speakers are separate sections that share one speaker list. */}
        <AgendaProvider initial={d.sessions ?? []} initialSpeakers={d.speakers ?? []} speakerKinds={SPEAKER_KINDS}>
          <Section k="agenda" id="agenda">
            <TagsField
              name="d_session_kinds"
              label="Agenda types"
              initial={d.sessionKinds ?? DEFAULT_SESSION_KINDS}
              placeholder="workshop"
              addLabel="Add a type"
              hint="The choices for each item's Type. Attendees can filter the agenda by them. Save to use new types below."
            />
            <AgendaEditor kinds={d.sessionKinds ?? DEFAULT_SESSION_KINDS} />
          </Section>

          <Section k="speakers" id="speakers">
            <SpeakersEditor />
          </Section>
        </AgendaProvider>
      </fieldset>

      <fieldset className="block" id="hosts">
        <legend className="h3">Hosts and organizations</legend>
        <p className="soft small">These show at the bottom of the event page.</p>
        <input type="hidden" name="d_hosts_field" value="1" />
        <div>
          <b>Hosted by</b>
          {team.length === 0 ? (
            <p className="soft small">No one on your team yet. Add admins or organizers under Members.</p>
          ) : (
            <div className="section-toggles">
              {team.map((p) => (
                <label key={p.id} className="inline">
                  <input type="checkbox" name="d_hosts" value={p.id} defaultChecked={(d.hosts ?? []).some((x) => x.id === p.id)} /> {p.name} <span className="soft small">({p.role})</span>
                </label>
              ))}
            </div>
          )}
        </div>
        <RowsField name="d_partners" label="Brought to you by" hint={`${org.name} is always listed first. Add any other organizations.`} addLabel="Add an organization" initial={partnersToText(d.partners)} cols={[{ label: "Organization", placeholder: "Baptize The World" }, { label: "Website", placeholder: "https://example.org", type: "url" }]} />
      </fieldset>

      <fieldset className="block" id="links">
        <legend className="h3">Slides and links</legend>
        <p className="soft small">Shows on the event page. Tick &quot;Team only&quot; to keep a link to your team.</p>
        <RowsField name="d_artifacts" label="Links" addLabel="Add a link" initial={artifactsToText(d.artifacts)} cols={[{ label: "Title", placeholder: "Opening slides" }, { label: "Link", placeholder: "https://docs.google.com/...", type: "url" }, { label: "Short description", placeholder: "From the welcome talk", span: 2 }, { label: "Team only", type: "check", checkValue: "team" }]} />
      </fieldset>


      <fieldset className="block" id="survey">
        <legend className="h3">After-event survey</legend>
        <p className="soft small">
          Build the survey here. From the day of the event, its page shows a button to take it, and it shows in the attendee hub.
          Answers appear under Reporting and in this event&apos;s Attendees report.
        </p>
        <RowsField
          name="d_survey_questions"
          label="Questions"
          hint="Choices are only for Pick one and Pick any; separate them with commas. Rewording a question starts it fresh in the report."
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
      </fieldset>

      <div className="row sticky-save">
        {event ? <AutoSave formId="event-form" /> : <button className="btn">Create event</button>}
        <Link href={`/${org.slug}/admin`} className="btn ghost">Back to events</Link>
      </div>
    </form>
  );
}
