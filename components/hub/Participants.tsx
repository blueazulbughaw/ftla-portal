import Link from "next/link";
import Avatar from "@/components/hub/Avatar";
import { hubContext } from "@/lib/hub-server";
import { eventStartIso } from "@/lib/time";
import Notice from "@/components/hub/Notice";
import { attendEvent, listMeInDirectory, unattendEvent } from "@/app/hub/actions";

type Person = { display_name: string; avatar_url: string | null; headline: string | null; skills: string[]; interests: string[]; share_token: string; linkedin_url: string | null; website_url: string | null };

/**
 * An event's Participants tab: who to connect with at this event, among people who chose to be in
 * the member directory. Before it starts: people going. From its start: only people who checked in
 * (from Luma, a Luma CSV, or the Check in button on the Attendees page).
 */
export default async function Participants({ eventKey: key, ok, error: msg }: { eventKey: string; ok?: string; error?: string }) {
  const { supabase, needsSetup, profile, eventKey, features, event, full } = await hubContext(`/hub/events/${key}/participants`, key);
  const started = Boolean(event?.date) && Date.now() >= new Date(eventStartIso(event.date, event.time)).getTime();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
  const over = started && event.date < today;
  let people: Person[] = [];
  let error: unknown = null;
  let hereCount: number | null = null;
  if (!needsSetup) {
    const res = await supabase.rpc("event_participants", { event_key: eventKey, here_only: started });
    people = (res.data ?? []) as Person[];
    error = res.error;
    if (started && !error) {
      const c = await supabase.rpc("event_here_count", { event_key: eventKey });
      hereCount = typeof c.data === "number" ? c.data : null;
    }
  }
  // Your own place on the list: going, checked in, listed in the directory.
  let mine: { status: string; checked_in: boolean } | null = null;
  if (!needsSetup && full.fromDb) {
    const m = await supabase.rpc("my_attendance", { event_key: eventKey });
    mine = ((m.data ?? []) as { status: string; checked_in: boolean }[])[0] ?? null;
  }
  const going = Boolean(mine && !["not_going", "declined", "cancelled", "canceled"].includes(mine.status));
  const today_ = today === event.date;
  const back = `/hub/events/${eventKey}/participants`;
  const unlisted = hereCount != null ? Math.max(hereCount - people.length, 0) : 0;
  return (
    <div className="hub-body">
      <Notice ok={ok} error={msg} />
      {full.fromDb && !over && (
        <div className="card attend">
          {started && today_ ? (
            mine?.checked_in ? (
              <p><b>You&apos;re checked in.</b> <span className="soft">Look for someone you haven&apos;t met yet.</span></p>
            ) : (
              <form action={attendEvent} className="row">
                <input type="hidden" name="event_key" value={eventKey} />
                <input type="hidden" name="here" value="1" />
                <span><b>At the event?</b> <span className="soft">Check in so others can find you.</span></span>
                <button className="btn">I&apos;m here</button>
              </form>
            )
          ) : going ? (
            <form action={unattendEvent} className="row">
              <input type="hidden" name="event_key" value={eventKey} />
              <span><b>You&apos;re going.</b> <span className="soft">On the day, come back here and tap I&apos;m here when you arrive.</span></span>
              <button className="btn ghost small">I can&apos;t make it</button>
            </form>
          ) : (
            <form action={attendEvent} className="row">
              <input type="hidden" name="event_key" value={eventKey} />
              <span><b>Coming?</b> <span className="soft">Let others know you&apos;ll be there.</span></span>
              <button className="btn">I&apos;m going</button>
            </form>
          )}
          {!profile?.in_directory && (
            <form action={listMeInDirectory} className="row">
              <input type="hidden" name="back" value={back} />
              <span className="soft small">You&apos;re hidden from this list right now. Show your name and card to others at events?</span>
              <button className="btn ghost small">Show me on the list</button>
            </form>
          )}
        </div>
      )}
      {Boolean(error) && <p className="notice">The participants list needs a database update. Ask an organizer to run the latest Supabase update.</p>}
      <p className="soft small">
        {started
          ? over
            ? "People who checked in at this event and chose to be listed in the member directory."
            : "Who's here now: people who checked in and chose to be listed in the member directory."
          : "Who's going: people registered for this event (or who saved sessions to their schedule) and chose to be listed in the member directory. Once the event starts, this shows only people who checked in."}
        {!profile?.in_directory && <> You can change what you share in <Link href="/hub/profile">My profile</Link>.</>}
        {features.includes("connect_cards") && <> Met someone? See <Link href="/hub/contacts">My contacts</Link>.</>}
      </p>
      {people.length === 0 ? (
        <div className="card"><p className="soft">{started ? "No one listed has checked in yet." : "No one is listed yet."}</p></div>
      ) : (
        <div className="grid">
          {people.map((p) => (
            <div key={p.share_token} className="card">
              <div className="row" style={{ alignItems: "center" }}>
                <Avatar name={p.display_name} url={p.avatar_url} />
                <div>
                  <strong>{p.display_name}</strong>
                  {p.headline && <div className="soft small">{p.headline}</div>}
                </div>
              </div>
              {p.skills?.length > 0 && <div className="chips"><span className="label">Skills</span>{p.skills.map((t) => <span key={t} className="chip">{t}</span>)}</div>}
              <div className="row small">
                <Link href={`/c/${p.share_token}`}>Contact card</Link>
                {p.linkedin_url && <a href={p.linkedin_url} target="_blank" rel="noopener">LinkedIn</a>}
                {p.website_url && <a href={p.website_url} target="_blank" rel="noopener">Website</a>}
              </div>
            </div>
          ))}
        </div>
      )}
      {unlisted > 0 && (
        <p className="soft small">
          {unlisted} more {unlisted === 1 ? "person" : "people"} {over ? "came" : "checked in"} but {unlisted === 1 ? "isn't" : "aren't"} listed in the member directory.
        </p>
      )}
    </div>
  );
}
