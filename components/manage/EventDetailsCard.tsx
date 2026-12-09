"use client";

import { usePathname, useSearchParams } from "next/navigation";
import TimeRangeField from "./TimeRangeField";
import EntryField from "./EntryField";
import { saveEventDetails } from "@/app/manage/actions";

type Ev = { id: string; title: string; starts_on: string; time_text?: string | null; place?: string | null; address?: string | null; status?: string | null; status_note?: string | null; price?: string | null };

/**
 * The event's name, date, time and place, at the top of every tab of the event's admin pages,
 * so it's always clear which event you're working on. On the Settings tab it saves with the
 * big Save button at the bottom; on the other tabs it has its own Save details button.
 */
export default function EventDetailsCard({ event, orgSlug, base }: { event: Ev; orgSlug: string; base: string }) {
  const path = usePathname();
  const saved = useSearchParams().get("ok") === "Details saved.";
  const onSettings = path === base;
  // On Settings, the fields belong to the main event form (id "event-form") further down the page.
  const form = onSettings ? "event-form" : undefined;
  const fields = (
    <>
      <label>Title<input name="title" form={form} required maxLength={160} defaultValue={event.title} /></label>
      <div className="form two">
        <label>Date<input name="starts_on" form={form} type="date" required defaultValue={event.starts_on} /></label>
        <TimeRangeField name="time_text" initial={event.time_text} form={form} />
      </div>
      <fieldset className="status-field">
        <legend>Is it still happening?</legend>
        <input type="hidden" name="d_status_field" value="1" form={form} />
        <div className="status-choices">
          {[
            { value: "", label: "Yes, as planned" },
            { value: "postponed", label: "Postponed" },
            { value: "cancelled", label: "Cancelled" },
          ].map((o) => (
            <label key={o.value || "on"} className={`choice status-${o.value || "on"}`}>
              <input type="radio" name="d_status" value={o.value} form={form} defaultChecked={(event.status ?? "") === o.value} /> <span>{o.label}</span>
            </label>
          ))}
        </div>
        <label className="status-note-field">
          What should people know? <span className="soft small">(optional)</span>
          <input name="d_status_note" form={form} maxLength={200} placeholder="Moved to January 15, same place." defaultValue={event.status_note ?? ""} />
        </label>
      </fieldset>
      <div className="form two">
        <label>Venue<input name="place" form={form} maxLength={160} placeholder="Venue name" defaultValue={event.place ?? ""} /></label>
        <label>Address<input name="address" form={form} maxLength={240} placeholder="Street, city" defaultValue={event.address ?? ""} /></label>
      </div>
      <EntryField name="price" initial={event.price} form={form} />
    </>
  );
  if (onSettings) {
    return (
      <section className="block form event-details-card" id="basics">
        <h2 className="h3">Details</h2>
        {fields}
        <p className="soft small">These save with the Save button at the bottom of the page.</p>
      </section>
    );
  }
  return (
    <form action={saveEventDetails} className="block form event-details-card" data-warn-unsaved>
      <input type="hidden" name="org_slug" value={orgSlug} />
      <input type="hidden" name="event_id" value={event.id} />
      <input type="hidden" name="back" value={path} />
      <h2 className="h3">Details</h2>
      {saved && <p className="notice" role="status">Details saved.</p>}
      {fields}
      <p><button className="btn">Save details</button></p>
    </form>
  );
}
