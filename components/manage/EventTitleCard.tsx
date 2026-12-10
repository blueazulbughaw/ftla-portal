"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The event's name at the top of every tab of its admin pages, so it's always clear which event
 * you're working on. On the Settings tab the name is editable and saves with the event form
 * (autosave); the date, time, place and the rest are in the Basics tab.
 */
export default function EventTitleCard({ title, base }: { title: string; base: string }) {
  const onSettings = usePathname() === base;
  return (
    <section className="block event-title-card">
      {onSettings ? (
        <label>
          <span className="soft small">Event name</span>
          <input name="title" form="event-form" required maxLength={160} defaultValue={title} aria-label="Event name" />
        </label>
      ) : (
        <div className="event-title-row">
          <h1 className="h2">{title}</h1>
          <Link href={base} className="small">Edit in Settings</Link>
        </div>
      )}
    </section>
  );
}
