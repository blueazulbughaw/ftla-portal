import Link from "next/link";
import Avatar from "@/components/hub/Avatar";
import { hubContext } from "@/lib/hub-server";
import { eventStartIso } from "@/lib/time";

type Person = { display_name: string; avatar_url: string | null; headline: string | null; skills: string[]; interests: string[]; share_token: string; linkedin_url: string | null; website_url: string | null };

/**
 * An event's Participants tab: who to connect with at this event, among people who chose to be in
 * the member directory. Before it starts: people going. From its start: only people who checked in
 * (from Luma, a Luma CSV, or the Check in button on the Attendees page).
 */
export default async function Participants({ eventKey: key }: { eventKey: string }) {
  const { supabase, needsSetup, profile, eventKey, features, event } = await hubContext(`/hub/events/${key}/participants`, key);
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
  const unlisted = hereCount != null ? Math.max(hereCount - people.length, 0) : 0;
  return (
    <div className="hub-body">
      {Boolean(error) && <p className="notice">The participants list needs a database update. Ask an organizer to run the latest Supabase update.</p>}
      <p className="soft small">
        {started
          ? over
            ? "People who checked in at this event and chose to be listed in the member directory."
            : "Who's here now: people who checked in and chose to be listed in the member directory."
          : "Who's going: people registered for this event (or who saved sessions to their schedule) and chose to be listed in the member directory. Once the event starts, this shows only people who checked in."}
        {!profile?.in_directory && <> You&apos;re not listed. <Link href="/hub/profile">Turn it on in My profile</Link>.</>}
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
