import Notice from "@/components/hub/Notice";
import { addTeammate, removeTeammate, setOrgRole } from "@/app/manage/actions";
import { manageContext } from "@/lib/manage";

export const metadata = { title: "Members" };

type Person = { user_id: string; role: string; display_name: string | null; email: string | null; joined_at: string | null };

const ROLE_LABEL: Record<string, string> = { owner: "Owner", admin: "Admin", organizer: "Organizer", member: "Member" };

// Everyone in this organization. People who sign up from its pages join as members,
// and admins can make them organizers or admins.
export default async function Members({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ org: slug }, { ok, error }] = await Promise.all([params, searchParams]);
  const { supabase, org, isOrgAdmin, user } = await manageContext(slug);
  const { data, error: loadError } = await supabase.rpc("org_people", { o: org.id });
  const people = (data ?? []) as Person[];
  const memberCount = people.filter((p) => p.role === "member").length;
  const hidden = (
    <>
      <input type="hidden" name="org_slug" value={org.slug} />
      <input type="hidden" name="org_id" value={org.id} />
    </>
  );
  return (
    <div className="grid2">
      <Notice ok={ok} error={error} />
      {loadError && (
        <p className="notice error">
          The members list needs a database update. Run supabase/updates/2026-12-org-members.sql in the Supabase SQL Editor.
        </p>
      )}
      <div className="block">
        <h2 className="h3">Members</h2>
        <p className="soft small">
          {people.length} {people.length === 1 ? "person" : "people"}, {memberCount} {memberCount === 1 ? "member" : "members"}.
          Anyone who signs up from your pages joins as a member. Organizers can add and edit events. Admins can also change settings and roles.
        </p>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Name</th><th>Role</th><th>Joined</th><th></th></tr>
            </thead>
            <tbody>
              {people.map((m) => (
                <tr key={m.user_id}>
                  <td><strong>{m.display_name ?? m.email}</strong><br /><span className="soft small">{m.email}</span></td>
                  <td>
                    {isOrgAdmin && m.role !== "owner" && m.user_id !== user.id ? (
                      <form action={setOrgRole} className="row">
                        {hidden}
                        <input type="hidden" name="user_id" value={m.user_id} />
                        <select name="role" defaultValue={m.role} aria-label={`Role for ${m.display_name ?? m.email}`}>
                          <option value="member">Member</option>
                          <option value="organizer">Organizer</option>
                          <option value="admin">Admin</option>
                        </select>
                        <button className="btn small ghost">Save</button>
                      </form>
                    ) : (
                      ROLE_LABEL[m.role] ?? m.role
                    )}
                  </td>
                  <td className="soft small">{m.joined_at ? new Date(m.joined_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : ""}</td>
                  <td>
                    {isOrgAdmin && m.role !== "owner" && m.user_id !== user.id && (
                      <form action={removeTeammate}>
                        {hidden}
                        <input type="hidden" name="user_id" value={m.user_id} />
                        <button className="linkbtn small">Remove</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {isOrgAdmin && (
          <form action={addTeammate} className="form">
            {hidden}
            <label>Add someone to the team by email<input name="email" type="email" required placeholder="They need to have signed in once" /></label>
            <label>
              Role
              <select name="role" defaultValue="organizer">
                <option value="organizer">Organizer</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <p><button className="btn small">Add to team</button></p>
          </form>
        )}
      </div>
    </div>
  );
}
