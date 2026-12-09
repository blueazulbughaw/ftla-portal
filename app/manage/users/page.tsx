import Link from "next/link";
import { redirect } from "next/navigation";
import Notice from "@/components/hub/Notice";
import { deleteUserAccount } from "@/app/manage/actions";
import { createClient, getUser, supabaseConfigured } from "@/lib/supabase/server";
import { isSiteAdmin } from "@/lib/site-admin";

export const metadata = { title: "All users" };
export const dynamic = "force-dynamic";

type U = { id: string; email: string | null; display_name: string | null; created_at: string; communities: string | null };

// Site admins only: every account on the Community Hub, across all communities, with a way to delete one for good.
export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string; ok?: string; error?: string }> }) {
  const { q = "", ok, error } = await searchParams;
  if (!supabaseConfigured()) redirect("/login");
  const me = await getUser();
  if (!me) redirect("/login?next=/manage/users");
  if (!(await isSiteAdmin())) redirect("/manage");
  const supabase = await createClient();
  const { data, error: loadError } = await supabase.rpc("site_users", { q: q.trim() });
  const users = (data ?? []) as U[];

  return (
    <div className="manage">
      <div className="block">
        <p className="label">Site admin</p>
        <h1 className="h2">All users</h1>
        <p className="soft small">Everyone with an account, in every community. Deleting an account removes their sign-in, profile, memberships, prayer requests, saved contacts and devices. It can&apos;t be undone.</p>
        <Notice ok={ok} error={error} />
        {loadError && (
          <p className="notice error">
            This page needs a database update. Run supabase/updates/2026-12-leaders-and-users.sql in the Supabase SQL Editor.
          </p>
        )}
        {!loadError && users.length === 0 && !q && (
          <p className="notice">
            No users showed up. Your account may need the site admin role in the database: see the last lines of
            supabase/updates/2026-12-leaders-and-users.sql.
          </p>
        )}
        <form className="row" role="search">
          <input name="q" defaultValue={q} placeholder="Search by name or email" aria-label="Search users" style={{ flex: 1 }} />
          <button className="btn small">Search</button>
          {q && <Link href="/manage/users" className="small">Clear</Link>}
        </form>
        <p className="soft small">{users.length} {users.length === 1 ? "user" : "users"}{users.length === 200 ? " (the newest 200; search to narrow it down)" : ""}.</p>
        <ul className="user-list">
          {users.map((u) => (
            <li key={u.id} className="card">
              <div>
                <b>{u.display_name || "No name yet"}</b>
                <span className="soft small">{u.email}</span>
                <span className="soft small">
                  {u.communities ? `In: ${u.communities}` : "Not in any community"} · Joined {new Date(u.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </span>
              </div>
              {u.id === me.id ? (
                <span className="soft small">This is you</span>
              ) : (
                <details className="user-delete">
                  <summary>Delete account</summary>
                  <form action={deleteUserAccount} className="form">
                    <input type="hidden" name="user_id" value={u.id} />
                    <input type="hidden" name="q" value={q} />
                    <label className="inline"><input type="checkbox" name="confirm" value="yes" required /> Yes, delete {u.display_name || u.email} for good</label>
                    <p><button className="btn small danger">Delete account</button></p>
                  </form>
                </details>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
