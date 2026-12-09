import Avatar from "@/components/hub/Avatar";
import Hero from "@/components/hub/Hero";
import Notice from "@/components/hub/Notice";
import PrayerTabs from "@/components/hub/PrayerTabs";
import { addPrayerRequest, deletePrayerRequest, setPrayerAnswered, thankPrayer } from "@/app/hub/prayer-actions";
import { hubBasics } from "@/lib/hub-server";
import { loadPrayerBank, PRAYER_SETUP } from "@/lib/prayer";
import { laTime } from "@/lib/time";

export const metadata = { title: "My Requests" };

// Share a prayer request, then see who prayed for you, read their prayers and thank them.
export default async function MyPrayers({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const { user, supabase } = await hubBasics("/hub/prayer");
  const [{ ready, requests }, { data: m }] = await Promise.all([
    loadPrayerBank(supabase),
    supabase.from("org_members").select("organizations(slug,name)").eq("user_id", user.id),
  ]);
  const communities = ((m ?? []) as unknown as { organizations: { slug: string; name: string } | null }[]).map((x) => x.organizations).filter((o): o is { slug: string; name: string } => Boolean(o));
  const mine = requests.filter((r) => r.is_mine);

  return (
    <>
      <Hero
        kicker="Carry each other's burdens"
        title="My Requests."
        intro="Share what you'd like prayer for and choose whether your name shows. The prayers people send you are only for you to read. When God answers, mark it answered and everyone who prayed will hear."
      />
      <div className="hub-body">
        <PrayerTabs />
        <Notice ok={ok} error={error} />
        {!ready && <p className="notice">{PRAYER_SETUP}</p>}

        {ready && communities.length === 0 && (
          <p className="notice">Join a community to share prayer requests. Open your community&apos;s invite link, or ask a leader for it.</p>
        )}

        {ready && communities.length > 0 && (
          <form action={addPrayerRequest} className="card form">
            <h2 className="h3">Share a prayer request</h2>
            <label>
              What would you like prayer for?
              <textarea name="body" rows={4} maxLength={2000} required placeholder="Please pray for…" />
            </label>
            {communities.length > 1 ? (
              <label>
                Share it with
                <select name="org" defaultValue={communities[0].slug}>
                  {communities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
              </label>
            ) : (
              <input type="hidden" name="org" value={communities[0].slug} />
            )}
            <fieldset className="choice-q">
              <legend>Show my name?</legend>
              <div className="choice-list">
                <label className="choice"><input type="radio" name="show_name" value="yes" defaultChecked /> Yes, show my name</label>
                <label className="choice"><input type="radio" name="show_name" value="no" /> No, share it without my name</label>
              </div>
            </fieldset>
            <p><button className="btn">Share prayer request</button></p>
          </form>
        )}

        {ready && mine.length > 0 && <h2 className="h3">Your requests</h2>}
        <ul className="prayer-list">
          {mine.map((r) => {
            const prayers = r.prayers ?? [];
            return (
              <li key={r.id} className="card prayer">
                <div className="prayer-head">
                  <div>
                    <b>{r.show_name ? "Shared with your name" : "Shared without your name"}</b>
                    <span className="soft small">{laTime(r.created_at)}{communities.length > 1 && <> · {r.org_name}</>}</span>
                  </div>
                  {r.answered_at && <span className="answered-badge">🙌 Answered</span>}
                </div>
                <p className="prayer-body">{r.body}</p>

                <div className="row">
                  <form action={setPrayerAnswered}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="answered" value={r.answered_at ? "no" : "yes"} />
                    <button className="btn ghost small">{r.answered_at ? "Mark as still praying" : "🙌 Mark as answered prayer"}</button>
                  </form>
                  <form action={deletePrayerRequest}>
                    <input type="hidden" name="id" value={r.id} />
                    <button className="linkbtn small">Remove</button>
                  </form>
                </div>

                <div className="prayers">
                  <p className="soft small">
                    {prayers.length === 0 ? "No one has marked that they prayed yet." : `🙏 ${prayers.length} ${prayers.length === 1 ? "person" : "people"} prayed for you`}
                  </p>
                  {prayers.map((p) => (
                    <div key={p.id} className="prayer-reply">
                      <Avatar name={p.name} url={p.avatar} size={36} />
                      <div className="prayer-reply-body">
                        <b>{p.name}</b> <span className="soft small">prayed · {laTime(p.created_at)}</span>
                        {p.message && <p className="prayer-words">{p.message}</p>}
                        {p.thanks ? (
                          <p className="soft small">💛 You thanked them{p.thanks_named ? "" : " without your name"}: “{p.thanks}”</p>
                        ) : (
                          <details className="thank">
                            <summary>💛 Say thank you</summary>
                            <form action={thankPrayer} className="form">
                              <input type="hidden" name="prayer_id" value={p.id} />
                              <label>
                                Your thank-you to {p.name}
                                <textarea name="thanks" rows={2} maxLength={1000} required placeholder="Thank you for praying for me." />
                              </label>
                              <label className="inline"><input type="checkbox" name="named" defaultChecked={r.show_name} /> Let them know it&apos;s from me</label>
                              <p><button className="btn small">Send thank-you</button></p>
                            </form>
                          </details>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
