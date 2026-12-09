import Link from "next/link";
import Avatar from "@/components/hub/Avatar";
import { hubContext } from "@/lib/hub-server";

type Person = { display_name: string; avatar_url: string | null; headline: string | null; skills: string[]; interests: string[]; share_token: string; linkedin_url: string | null; website_url: string | null };

// An event's Participants tab: people at this event who chose to be in the member directory.
export default async function Participants({ eventKey: key }: { eventKey: string }) {
  const { supabase, needsSetup, profile, eventKey, features } = await hubContext(`/hub/events/${key}/participants`, key);
  const { data, error } = needsSetup ? { data: [], error: null } : await supabase.rpc("event_participants", { event_key: eventKey });
  const people = (data ?? []) as Person[];
  return (
    <div className="hub-body">
      {error && <p className="notice">The participants list needs a database update. Ask an organizer to run the latest Supabase update.</p>}
      <p className="soft small">
        People registered for this event (or who saved sessions to their schedule) and chose to be listed in the member directory.
        {!profile?.in_directory && <> You&apos;re not listed. <Link href="/hub/profile">Turn it on in My profile</Link>.</>}
        {features.includes("connect_cards") && <> Met someone? See <Link href="/hub/contacts">My contacts</Link>.</>}
      </p>
      {people.length === 0 ? (
        <div className="card"><p className="soft">No one is listed yet.</p></div>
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
              {p.skills.length > 0 && <div className="chips"><span className="label">Skills</span>{p.skills.map((t) => <span key={t} className="chip">{t}</span>)}</div>}
              <div className="row small">
                <Link href={`/c/${p.share_token}`}>Contact card</Link>
                {p.linkedin_url && <a href={p.linkedin_url} target="_blank" rel="noopener">LinkedIn</a>}
                {p.website_url && <a href={p.website_url} target="_blank" rel="noopener">Website</a>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
