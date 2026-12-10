import Link from "next/link";
import { byLeaderOrder } from "@/lib/leaders";
import CommunityTabs from "@/components/hub/CommunityTabs";
import Hero from "@/components/hub/Hero";
import Avatar from "@/components/hub/Avatar";
import { SetupNotice } from "@/components/hub/Notice";
import { hubContext } from "@/lib/hub-server";

export const metadata = { title: "Member directory" };

type Member = { display_name: string; avatar_url: string | null; headline: string | null; share_token: string; title?: string | null; region?: string | null };

// Profile cards. Each opens the person's contact card, which shows only what they chose to share.
// Community leaders (people an admin gave a title) come first.
export default async function Directory({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const { supabase, needsSetup, profile, full } = await hubContext("/hub/directory");
  const term = q.trim().slice(0, 60);
  // Only current members of the community this hub is showing.
  let data: unknown[] | null = [];
  if (!needsSetup) {
    const scoped = await supabase.rpc("directory_search", { q: term, o: full.org.id ?? null });
    // Before the 2026-12-directory-members-only.sql update the function takes only the search text.
    data = scoped.error ? (await supabase.rpc("directory_search", { q: term })).data : scoped.data;
  }
  const people = (data ?? []) as Member[];
  const leaders = byLeaderOrder(people.filter((p) => p.title), (p) => p.title, (p) => p.display_name);
  const members = people.filter((p) => !p.title);

  const Card = ({ p }: { p: Member }) => (
    <Link href={`/c/${p.share_token}`} className={`person-card ${p.title ? "is-leader" : ""}`}>
      <Avatar name={p.display_name} url={p.avatar_url} size={64} />
      <b>{p.display_name}</b>
      {p.title && <span className="pill small">{p.title}</span>}
      {p.headline && <span className="soft small">{p.headline}</span>}
      {p.region && <span className="soft small">{p.region}</span>}
    </Link>
  );

  return (
    <>
      <Hero kicker="Community" title="Member directory." intro="Tap someone to see their profile. Each person shows only what they chose to share." />
      <div className="hub-body">
        <CommunityTabs />
        {needsSetup && <SetupNotice />}
        {!profile?.in_directory && (
          <p className="notice">You&apos;re not listed yet. <Link href="/hub/profile">Turn it on in My profile</Link> and add your skills and interests.</p>
        )}
        <form className="row res-search">
          <input name="q" defaultValue={q} placeholder="Search a name, skill, interest or area" aria-label="Search the directory" />
          <button className="btn small">Search</button>
          {q && <Link href="/hub/directory" className="btn ghost small">Clear</Link>}
        </form>
        <p className="soft small">{people.length} {people.length === 1 ? "person" : "people"}{q ? ` matching "${q}"` : ""}</p>

        {leaders.length > 0 && (
          <section className="stack">
            <h2 className="h3">Community leaders</h2>
            <div className="people-grid">{leaders.map((p) => <Card key={p.share_token} p={p} />)}</div>
          </section>
        )}
        {members.length > 0 && (
          <section className="stack">
            {leaders.length > 0 && <h2 className="h3">Members</h2>}
            <div className="people-grid">{members.map((p) => <Card key={p.share_token} p={p} />)}</div>
          </section>
        )}
      </div>
    </>
  );
}
