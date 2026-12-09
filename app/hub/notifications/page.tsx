import Link from "next/link";
import Icon from "@/components/Icon";
import Hero from "@/components/hub/Hero";
import { readAllNotifications } from "@/app/hub/prayer-actions";
import { hubBasics } from "@/lib/hub-server";
import { laTime } from "@/lib/time";

export const metadata = { title: "Notifications" };

type N = { id: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string };

// Everything the bell counts: prayers for you, answered prayers you prayed for, thank-yous.
// Opening one marks it read and goes to its page.
export default async function Notifications() {
  const { user, supabase } = await hubBasics("/hub/notifications");
  const { data, error } = await supabase.from("notifications").select("id,title,body,link,read_at,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  const items = (data ?? []) as N[];
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <>
      <Hero kicker="For you" title="Notifications." intro="Prayers for you, answered prayers you prayed for, and thank-you notes." />
      <div className="hub-body">
        {error && <p className="notice">Notifications need a database update. Ask your admin to run supabase/updates/2026-12-notifications.sql in the Supabase SQL Editor.</p>}
        {unread > 0 && (
          <form action={readAllNotifications}>
            <button className="btn ghost small">Mark All as Read</button>
          </form>
        )}
        {!error && items.length === 0 && (
          <div className="card"><div className="empty"><span className="card-ico"><Icon name="bell" /></span><b>Nothing here yet.</b></div></div>
        )}
        <ul className="notif-list">
          {items.map((n) => {
            const inner = (
              <>
                <b>{n.title}</b>
                {n.body && <p>{n.body}</p>}
                <span className="soft small">{laTime(n.created_at)}</span>
              </>
            );
            return (
              <li key={n.id} className={n.read_at ? "is-read" : "is-unread"}>
                {n.link ? <Link href={`/hub/notifications/open?id=${n.id}`} className="card notif-card">{inner}</Link> : <div className="card notif-card">{inner}</div>}
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
