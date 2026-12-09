import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Site admin" };

type Row = { id: string; slug: string; name: string; created_at: string | null; org_members: { role: string; organizer: boolean | null }[] };

// Every community on the Community Hub, with a way into each one's admin.
export default async function SiteAdminCommunities() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("organizations").select("id,slug,name,created_at,org_members(role,organizer)").order("name");
  const orgs = (data ?? []) as unknown as Row[];
  // Before the platform admin update, only communities you belong to show their members.
  const needsUpdate = !error && orgs.length > 0 && orgs.every((o) => o.org_members.length === 0);

  return (
    <div className="block">
      <div className="card-head">
        <div>
          <h2 className="h3">Communities <span className="count">{orgs.length}</span></h2>
          <p className="soft small">Open any community&apos;s admin to change its settings, homepage, events, members and leads. You don&apos;t need to be a member.</p>
        </div>
        <Link href="/manage/new" className="btn small">+ Start a community</Link>
      </div>
      {error && <p className="notice error">Couldn&apos;t load communities: {error.message}</p>}
      {needsUpdate && (
        <p className="notice">
          To manage communities you don&apos;t belong to, run supabase/updates/2026-12-platform-admin.sql in the Supabase SQL Editor,
          and give this account the admin role (see the end of that file).
        </p>
      )}
      <ul className="user-list">
        {orgs.map((o) => {
          const admins = o.org_members.filter((m) => m.role === "admin" || m.role === "owner").length;
          const leads = o.org_members.filter((m) => m.organizer).length;
          return (
            <li key={o.id} className="card">
              <div>
                <b>{o.name}</b>
                <span className="soft small">/{o.slug}</span>
                <span className="soft small">
                  {o.org_members.length} {o.org_members.length === 1 ? "person" : "people"} · {admins} {admins === 1 ? "admin" : "admins"} · {leads} {leads === 1 ? "lead" : "leads"}
                </span>
              </div>
              <div className="row">
                <Link href={`/${o.slug}`} className="btn ghost small">Homepage</Link>
                <Link href={`/${o.slug}/admin`} className="btn small">Open admin</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
