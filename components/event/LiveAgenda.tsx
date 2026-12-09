"use client";

import { useEffect, useState } from "react";
import { to12, type Session } from "@/lib/hub";

/** Today's date (YYYY-MM-DD) and time (HH:MM) in Los Angeles, where events happen. */
function laNow() {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { date: `${g("year")}-${g("month")}-${g("day")}`, time: `${g("hour")}:${g("minute")}` };
}

/** Ticks once a minute. Null until the page has loaded, so the server and browser match. */
function useNow() {
  const [now, setNow] = useState<ReturnType<typeof laNow> | null>(null);
  useEffect(() => {
    setNow(laNow());
    const id = setInterval(() => setNow(laNow()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** The session happening now: the last one that has started. The final item (like "Doors close") ends the day. */
function current(sessions: Session[], time: string) {
  const started = sessions.filter((s) => s.start <= time);
  const next = sessions.find((s) => s.start > time);
  const over = sessions.length > 1 && started.length === sessions.length;
  return { now: over ? undefined : started[started.length - 1], next, over };
}

/** A short line under the title: days to go, what's on now, or thank you. */
export function LiveStatus({ date, sessions }: { date: string; sessions: Session[] }) {
  const now = useNow();
  if (!now) return <p className="ev-status" aria-hidden="true">&nbsp;</p>;
  const doors = sessions[0];
  let text: string;
  let live = false;
  if (now.date < date) {
    const n = days(now.date, date);
    text = `${n === 1 ? "Tomorrow" : `In ${n} days`}${doors ? ` · Doors open at ${to12(doors.start)}` : ""}`;
  } else if (now.date > date) {
    text = "Thank you for coming";
  } else {
    const c = current(sessions, now.time);
    if (c.over) text = "Thank you for coming";
    else if (!c.now) text = `Today${doors ? ` · Doors open at ${to12(doors.start)}` : ""}`;
    else {
      live = true;
      text = `Now: ${c.now.title}${c.next ? ` · Next: ${c.next.title} at ${to12(c.next.start)}` : ""}`;
    }
  }
  return (
    <p className={`ev-status${live ? " live" : ""}`} role="status">
      {live && <span className="ev-dot" aria-hidden="true" />}
      {text}
    </p>
  );
}

const KIND_CLASS: Record<string, string> = { lament: "t-lament", discern: "t-discern", build: "t-build", steward: "t-steward" };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The day's agenda, split into morning and afternoon, with what's happening now marked. */
export function LiveAgenda({ date, sessions, plainKind }: { date: string; sessions: Session[]; plainKind?: string }) {
  const now = useNow();
  const nowId = now && now.date === date ? current(sessions, now.time).now?.id : undefined;
  const halves = [
    ["Morning", sessions.filter((s) => s.start < "12:00")],
    ["Afternoon", sessions.filter((s) => s.start >= "12:00")],
  ] as const;
  return (
    <div className="ev-agenda">
      {halves.map(([label, list]) =>
        list.length ? (
          <div key={label}>
            <h3 className="ev-agenda-half">{label}</h3>
            <ol>
              {list.map((s) => {
                const kind = s.kind && s.kind !== plainKind ? s.kind : "";
                return (
                  <li key={s.id} className={`${kind === "deadline" ? "deadline" : ""}${s.id === nowId ? " now" : ""}`} aria-current={s.id === nowId ? "time" : undefined}>
                    <time>{to12(s.start)}</time>
                    <div>
                      <b>{s.title}</b>
                      {kind && kind !== "deadline" && <span className={`pill small ${KIND_CLASS[kind] ?? ""}`}>{cap(kind)}</span>}
                      {s.id === nowId && <span className="pill small ev-now">Now</span>}
                      {(s.speakers?.length || s.speaker) && <span className="soft"> · {s.speakers?.join(", ") || s.speaker}</span>}
                      {s.description && <p className="soft">{s.description}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        ) : null,
      )}
    </div>
  );
}
