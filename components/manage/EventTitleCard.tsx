"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { copyEvent } from "@/app/manage/actions";

type Props = { title: string; base: string; orgSlug: string; eventId: string; publicHref: string };

/**
 * The event's name at the top of every tab of its admin pages, so it's always clear which event
 * you're working on, with a link to its public page and a Use as template button beside it.
 * On the Settings tab the name is editable and saves with the event form (autosave).
 */
export default function EventTitleCard({ title, base, orgSlug, eventId, publicHref }: Props) {
  const onSettings = usePathname() === base;
  const [copying, setCopying] = useState(false);
  return (
    <section className="block event-title-card">
      <div className="event-title-row">
        {onSettings ? (
          <label className="event-title-name">
            <span className="soft small">Event name</span>
            <input name="title" form="event-form" required maxLength={160} defaultValue={title} aria-label="Event name" />
          </label>
        ) : (
          <div className="event-title-name">
            <h1 className="h2">{title}</h1>
            <Link href={base} className="small">Edit in Settings</Link>
          </div>
        )}
        <div className="event-title-actions">
          <a href={publicHref} target="_blank" rel="noopener" className="small">View event page ↗</a>
          <button type="button" className="btn small ghost-plain" aria-expanded={copying} onClick={() => setCopying((v) => !v)}>
            Use as template
          </button>
        </div>
      </div>
      {copying && (
        <form action={copyEvent} className="form copy-event-form">
          <p className="soft small">Copy this event, with all its sections, to a new date.</p>
          <input type="hidden" name="org_slug" value={orgSlug} />
          <input type="hidden" name="event_id" value={eventId} />
          <div className="form two">
            <label>New date<input type="date" name="starts_on" required /></label>
            <label>Title for the copy<input name="title" defaultValue={title} maxLength={160} /></label>
          </div>
          <label className="inline"><input type="checkbox" name="copy_plan" defaultChecked /> Also copy the planning to-dos, budget, promotion plan and shopping list (reset to not started)</label>
          <div className="row">
            <button className="btn small">Make a copy</button>
            <button type="button" className="btn small ghost-plain" onClick={() => setCopying(false)}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}
