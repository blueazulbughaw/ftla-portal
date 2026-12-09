import Link from "next/link";
import Notice from "@/components/hub/Notice";
import { importStarterEvents } from "@/app/manage/actions";
import { manageContext } from "@/lib/manage";
import { HOME_ORG_SLUG } from "@/lib/data";
import { formatLong, monthDay } from "@/lib/events";

type Row = { id: string; slug: string; title: string; starts_on: string; published: boolean; event_types: { name: string } | null };

export default async function OrgEvents({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ org: slug }, { ok, error }] = await Promise.all([params, searchParams]);
  const { supabase, org } = await manageContext(slug);
  const { data } = await supabase.from("events").select("id,slug,title,starts_on,published,event_types(name)").eq("org_id", org.id).order("starts_on", { ascending: false });
  const events = (data ?? []) as unknown as Row[];
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
  const up = events.filter((e) => e.starts_on >= today).sort((a, b) => a.starts_on.localeCompare(b.starts_on));
  const done = events.filter((e) => e.starts_on < today);
  // One card per event. Everything about the event is edited inside its Event Settings.
  const card = (e: Row) => {
    const { mo, dd } = monthDay(e.starts_on);
    return (
      <div key={e.id} className="admin-card">
        <Link href={`/${org.slug}/admin/events/${e.id}`} className="admin-card-main">
          <span className="date-tile"><span className="mo">{mo}</span><span className="dd">{dd}</span></span>
          <span className="admin-card-body">
            <b>{e.title}</b>
            <span className="soft small">{formatLong(e.starts_on)}{e.event_types?.name ? ` · ${e.event_types.name}` : ""}</span>
            <span><span className={`pill small ${e.published ? "" : "soon"}`}>{e.published ? "Published" : "Draft"}</span></span>
          </span>
        </Link>
        <div className="row admin-card-actions">
          <Link href={`/${org.slug}/admin/events/${e.id}`} className="btn small">Event settings</Link>
          {e.published && <a href={`/${org.slug}/events/${e.slug}`} target="_blank" rel="noopener" className="btn ghost small">View page ↗</a>}
        </div>
      </div>
    );
  };
  return (
    <div className="block">
      <div className="card-head">
        <div>
          <h2 className="h3">Events</h2>
          <p className="soft small">Drafts only show here. Tick Published on an event to put it on your public page.</p>
        </div>
        <Link href={`/${org.slug}/admin/events/new`} className="btn">Add an event</Link>
      </div>
      <Notice ok={ok} error={error} />
      {events.length === 0 ? (
        <p className="soft">No events yet. Add your first one.</p>
      ) : (
        <>
          <h3 className="h3">Upcoming <span className="count">{up.length}</span></h3>
          {up.length ? <div className="admin-cards">{up.map(card)}</div> : <p className="soft small">Nothing coming up. Add an event.</p>}
          {done.length > 0 && (
            <details className="past">
              <summary>Past events ({done.length})</summary>
              <div className="admin-cards">{done.map(card)}</div>
            </details>
          )}
        </>
      )}
      {org.slug === HOME_ORG_SLUG && (
        <form action={importStarterEvents} className="card">
          <input type="hidden" name="org_id" value={org.id} />
          <strong>Restore the built-in FaithTech LA events</strong>
          <p className="soft small">The events the site shipped with (SoCal Hackathon, DevFest and the rest) were copied into this list so you can edit or remove them. This brings back any you removed. Events already here are left alone.</p>
          <p><button className="btn ghost small">Restore built-in events</button></p>
        </form>
      )}
    </div>
  );
}
