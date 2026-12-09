import Link from "next/link";
import Icon from "@/components/Icon";
import Avatar from "@/components/hub/Avatar";
import Hero from "@/components/hub/Hero";
import Notice from "@/components/hub/Notice";
import PrayButton from "@/components/hub/PrayButton";
import PrayerTabs from "@/components/hub/PrayerTabs";
import { deletePrayerRequest } from "@/app/hub/prayer-actions";
import { hubBasics } from "@/lib/hub-server";
import { loadPrayerBank, prayedNames, PRAYER_SETUP } from "@/lib/prayer";
import { laTime } from "@/lib/time";

export const metadata = { title: "Prayer Requests" };

// Everyone's prayer requests in my communities. Tap Send My Prayers; your words go only to the requester.
export default async function PrayerBank({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const { user, supabase } = await hubBasics("/hub/prayer/requests");
  const [{ ready, requests }, { data: roles }] = await Promise.all([
    loadPrayerBank(supabase),
    supabase.from("org_members").select("role, organizations(slug)").eq("user_id", user.id),
  ]);
  const memberships = (roles ?? []) as unknown as { role: string; organizations: { slug: string } | null }[];
  // The community's team can remove a request, to keep the prayer bank kind and safe.
  const teamOf = new Set(memberships.filter((m) => m.role !== "member" && m.organizations).map((m) => m.organizations!.slug));
  const manyCommunities = memberships.length > 1;
  const others = requests.filter((r) => !r.is_mine);

  return (
    <>
      <Hero
        kicker="Pray for one another"
        title="Prayer Requests."
        intro="Prayer requests from your community. Tap Send My Prayers to let them know you prayed, and add a prayer if you like. Others see only who prayed; only the requester reads what you write."
      />
      <div className="hub-body">
        <PrayerTabs />
        <Notice ok={ok} error={error} />
        {!ready && <p className="notice">{PRAYER_SETUP}</p>}
        {ready && others.length === 0 && (
          <div className="card">
            <div className="empty">
              <span className="card-ico"><Icon name="heart" /></span>
              <b>No prayer requests yet.</b>
              <p className="soft small">When someone in your community shares one, it will show here.</p>
              <Link className="btn small" href="/hub/prayer">Request A Prayer</Link>
            </div>
          </div>
        )}
        <ul className="prayer-list">
          {others.map((r) => (
            <li key={r.id} className="card prayer">
              <div className="prayer-head">
                {r.author_name ? <Avatar name={r.author_name} url={r.author_avatar} size={40} /> : <span className="avatar anon" style={{ width: 40, height: 40, margin: 0 }} aria-hidden="true"><Icon name="user" size={20} /></span>}
                <div>
                  <b>{r.author_name ?? "A member (name hidden)"}</b>
                  <span className="soft small">
                    {laTime(r.created_at)}
                    {manyCommunities && <> · {r.org_name}</>}
                  </span>
                </div>
                {r.answered_at && <span className="answered-badge">Answered</span>}
              </div>
              <p className="prayer-body">{r.body}</p>
              {r.prayed_by.length > 0 && (
                <p className="soft small prayed-by">
                  Prayed: {prayedNames(r.prayed_by)}
                </p>
              )}
              <PrayButton requestId={r.id} prayed={r.i_prayed} message={r.my_message} />
              {r.my_thanks && (
                <div className="thanks-note">
                  <b>{r.thanks_from ?? "The person you prayed for"} said thank you</b>
                  <p>{r.my_thanks}</p>
                </div>
              )}
              {teamOf.has(r.org_slug) && (
                <form action={deletePrayerRequest} className="prayer-mod">
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="from" value="bank" />
                  <button className="linkbtn small">Remove (community team)</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
