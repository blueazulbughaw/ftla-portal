import AddonGate from "@/components/manage/AddonGate";
import { signupOptions } from "@/lib/signup";
import AutoSubmitCheckbox from "@/components/manage/AutoSubmitCheckbox";
import { manageContext } from "@/lib/manage";

type Person = {
  user_id: string;
  role: string;
  organizer?: boolean | null;
  display_name: string | null;
  email: string | null;
  region?: string | null;
  heard_from?: string | null;
  gender?: string | null;
  work?: string[] | null;
  signup_answers?: Record<string, string | string[]> | null;
  serve?: string[] | null;
  contact_to_volunteer?: boolean | null;
};

type Row = { label: string; people: Person[] };

/** Counts people per answer. Multi-pick answers count a person once per choice. */
function tally(people: Person[], pick: (p: Person) => string[]): Row[] {
  const map = new Map<string, Person[]>();
  for (const p of people) for (const a of pick(p)) map.set(a, [...(map.get(a) ?? []), p]);
  return [...map.entries()].map(([label, people]) => ({ label, people })).sort((a, b) => b.people.length - a.people.length || a.label.localeCompare(b.label));
}

const nameOf = (p: Person) => p.display_name || (p.email ?? "").split("@")[0] || "Member";

/** One answer per row with a bar. Click a row to see who. */
function Breakdown({ rows, empty }: { rows: Row[]; empty: string }) {
  if (!rows.length) return <p className="soft small">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.people.length), 1);
  return (
    <ul className="who-list">
      {rows.map((r) => (
        <li key={r.label}>
          <details>
            <summary>
              <span className="bars-label">{r.label}</span>
              <span className="bars-track"><span className="bars-fill" style={{ width: `${(r.people.length / max) * 100}%` }} /></span>
              <span className="bars-num">{r.people.length}</span>
            </summary>
            <ul className="who">
              {r.people.map((p) => (
                <li key={p.user_id}>
                  <b>{nameOf(p)}</b>
                  {p.email && <a className="small" href={`mailto:${p.email}`}>{p.email}</a>}
                </li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ul>
  );
}

export const metadata = { title: "Demographics" };

// Member demographics: where members are, how they heard about us, what they do and how they'd help.
// Click any answer to see who gave it. Each event has its own Attendees report.
export default async function Reports({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ leads?: string; f?: string }> }) {
  const [{ org: slug }, sp] = await Promise.all([params, searchParams]);
  // Leads and admins are counted unless the box is unticked (the form sends f=1 with or without leads=1).
  const includeTeam = !sp.f || sp.leads === "1";
  const { supabase, org, hasAddon } = await manageContext(slug);
  if (!hasAddon("reporting")) return <AddonGate addon="reporting" org={org.slug} />;

  const [{ data, error }, options] = await Promise.all([supabase.rpc("org_people", { o: org.id }), signupOptions(supabase)]);
  const everyone = (data ?? []) as Person[];
  const onTeam = (p: Person) => p.role !== "member" || Boolean(p.organizer);
  const teamCount = everyone.filter(onTeam).length;
  const people = includeTeam ? everyone : everyone.filter((p) => !onTeam(p));
  const volunteers = people.filter((p) => p.contact_to_volunteer);
  const needsUpdate = Boolean(error) || (people.length > 0 && !("work" in people[0]));
  const notYet = "No answers yet. People answer when they first sign in, or on My Profile.";

  return (
    <div className="attendees">
      <h2 className="h3">Demographics</h2>
      <p className="soft small">Everyone in {org.name}, by their sign-up answers. Click an answer to see who.</p>
      <form className="row" method="get">
        <input type="hidden" name="f" value="1" />
        <label className="inline">
          <AutoSubmitCheckbox name="leads" value="1" defaultChecked={includeTeam} label="Include leads and/or admins" /> Include leads and/or admins ({teamCount})
        </label>
        <noscript><button className="btn small">Update</button></noscript>
      </form>
      {!includeTeam && <p className="soft small">Showing members only: {teamCount} {teamCount === 1 ? "person who is a lead and/or admin is" : "people who are leads and/or admins are"} left out of every number below.</p>}
      {needsUpdate && <p className="notice">Run <code>supabase/updates/2026-12-member-reporting.sql</code> in Supabase to see what members do and how they&apos;d help.</p>}

      <div className="tiles">
        <div className="tile"><b>{people.length}</b><span>{people.length === 1 ? "person" : "people"}</span></div>
        <div className="tile t-reg"><b>{people.filter((p) => p.role === "member").length}</b><span>members</span></div>
        {includeTeam && <div className="tile t-in"><b>{people.filter(onTeam).length}</b><span>leads and/or admins</span></div>}
        <div className="tile"><b>{volunteers.length}</b><span>open to volunteering</span></div>
      </div>

      <div className="grid2">
        <div className="block">
          <h3 className="h3">Male or female</h3>
          {people.length > 0 && !("gender" in people[0]) ? (
            <p className="soft small">Run <code>supabase/updates/2026-12-gender.sql</code> in Supabase to see this.</p>
          ) : (
            <Breakdown rows={tally(people, (p) => [p.gender || "No answer yet"])} empty={notYet} />
          )}
        </div>
        <div className="block">
          <h3 className="h3">How they heard about us</h3>
          <Breakdown rows={tally(people, (p) => (p.heard_from ? [p.heard_from] : []))} empty={notYet} />
        </div>
        <div className="block">
          <h3 className="h3">Where they are</h3>
          <Breakdown rows={tally(people, (p) => (p.region ? [p.region] : []))} empty={notYet} />
        </div>
        <div className="block">
          <h3 className="h3">What they do</h3>
          <Breakdown rows={tally(people, (p) => p.work ?? [])} empty={notYet} />
        </div>
        <div className="block">
          <h3 className="h3">How they&apos;d like to help</h3>
          <Breakdown rows={tally(people, (p) => p.serve ?? [])} empty={notYet} />
        </div>
        {/* The questions added under Sign-up questions. Paragraph answers are long, so only how many answered. */}
        {options.custom.map((q) => {
          const answer = (p: Person) => p.signup_answers?.[q.id];
          return (
            <div key={q.id} className="block">
              <h3 className="h3">{q.label}</h3>
              {people.length > 0 && !("signup_answers" in people[0]) ? (
                <p className="soft small">Run <code>supabase/updates/2026-12-custom-signup-questions.sql</code> in Supabase to see this.</p>
              ) : q.type === "long" ? (
                <p className="soft">{people.filter((p) => answer(p)).length} of {people.length} answered.</p>
              ) : (
                <Breakdown rows={tally(people, (p) => { const a = answer(p); return Array.isArray(a) ? a : a ? [a] : []; })} empty={notYet} />
              )}
            </div>
          );
        })}
      </div>

      <div className="block">
        <h3 className="h3">Contact me about volunteering</h3>
        {volunteers.length === 0 ? (
          <p className="soft small">Nobody has asked to be contacted yet.</p>
        ) : (
          <ul className="who">
            {volunteers.map((p) => (
              <li key={p.user_id}>
                <b>{nameOf(p)}</b>
                {p.email && <a className="small" href={`mailto:${p.email}`}>{p.email}</a>}
                {(p.serve ?? []).length > 0 && <span className="soft small">{p.serve!.join(", ")}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
