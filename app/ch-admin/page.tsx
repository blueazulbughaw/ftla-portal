import Link from "next/link";
import Notice from "@/components/hub/Notice";
import { deleteCommunity, setCommunityAdmin } from "@/app/manage/actions";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Site admin" };

type Row = { id: string; slug: string; name: string; created_at: string | null; people: number; admins: number; leads: number };

// Every community on the Community Hub. Site admins don't manage a community from inside:
// they start one (handing it to its leader), give it an admin, or delete it.
export default async function SiteAdminCommunities({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const supabase = await createClient();
  const { data, error: loadError } = await supabase.rpc("site_communities");
  const orgs = (data ?? []) as Row[];

  return (
    <div className="block">
      <div className="card-head">
        <div>
          <h2 className="h3">Communities <span className="count">{orgs.length}</span></h2>
          <p className="soft small">Each community is run by its own admins and leads. From here you can start one, give one an admin, or delete one.</p>
        </div>
        <Link href="/ch-admin/new" className="btn small">+ Start a community</Link>
      </div>
      <Notice ok={ok} error={error} />
      {loadError && (
        <p className="notice error">
          This page needs a database update. Run supabase/updates/2026-12-platform-admin.sql in the Supabase SQL Editor,
          and give this account the admin role (see the end of that file).
        </p>
      )}
      {!loadError && orgs.length === 0 && (
        <p className="notice">No communities showed up. If you expected some, this account may still need the admin role: see the end of supabase/updates/2026-12-platform-admin.sql.</p>
      )}
      <ul className="user-list">
        {orgs.map((o) => (
          <li key={o.id} className="card">
            <div>
              <b>{o.name}</b>
              <span className="soft small">/{o.slug}</span>
              <span className="soft small">
                {o.people} {o.people === 1 ? "person" : "people"} · {o.admins} {o.admins === 1 ? "admin" : "admins"} · {o.leads} {o.leads === 1 ? "lead" : "leads"}
              </span>
              {o.admins === 0 && <span className="error-text small">No admin: give it one so someone can run it.</span>}
            </div>
            <div className="site-actions">
              <Link href={`/${o.slug}`} className="btn ghost small">Homepage</Link>
              <details className="user-delete make-admin">
                <summary>Make admin</summary>
                <form action={setCommunityAdmin} className="form">
                  <input type="hidden" name="org_id" value={o.id} />
                  <label>Their email<input name="email" type="email" required placeholder="They need to have signed in once" /></label>
                  <p><button className="btn small">Make admin of {o.name}</button></p>
                </form>
              </details>
              <details className="user-delete">
                <summary>Delete community</summary>
                <form action={deleteCommunity} className="form">
                  <input type="hidden" name="org_id" value={o.id} />
                  <p className="soft small">This deletes {o.name} for good: its homepage, events, registrations, members list, prayer requests and settings. People&apos;s accounts stay. It can&apos;t be undone.</p>
                  <label>Type <b>{o.name}</b> to confirm<input name="confirm_name" required autoComplete="off" /></label>
                  <p><button className="btn small danger">Delete {o.name}</button></p>
                </form>
              </details>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
