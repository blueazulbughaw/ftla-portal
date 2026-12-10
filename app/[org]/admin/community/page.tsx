import Notice from "@/components/hub/Notice";
import AutoSubmitCheckbox from "@/components/manage/AutoSubmitCheckbox";
import { addTeamMember, removeTeammate, setMemberRoles } from "@/app/manage/actions";
import Link from "next/link";
import { manageContext } from "@/lib/manage";
import QRCode from "qrcode";
import { siteOrigin } from "@/lib/site";
import CopyLink from "@/components/manage/CopyLink";

export const metadata = { title: "Members" };

type Person = { user_id: string; role: string; display_name: string | null; email: string | null; joined_at: string | null; region?: string | null; share_token?: string | null; title?: string | null; organizer?: boolean | null; serve?: string[] | null; contact_to_volunteer?: boolean | null };

// Everyone in this organization. People who sign up from its pages join as members,
// and admins can make them organizers or admins.
export default async function Members({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ ok?: string; error?: string; q?: string }> }) {
  const [{ org: slug }, { ok, error, q = "" }] = await Promise.all([params, searchParams]);
  const { supabase, org, isOrgAdmin, user } = await manageContext(slug);
  const { data, error: loadError } = await supabase.rpc("org_people", { o: org.id });
  const everyone = (data ?? []) as Person[];
  const needle = q.trim().toLowerCase();
  const people = needle ? everyone.filter((p) => `${p.display_name ?? ""} ${p.email ?? ""} ${p.region ?? ""}`.toLowerCase().includes(needle)) : everyone;
  // The community's invite link, with this site's own address so it works wherever it is pasted.
  // Scanning the QR code opens the same link, so people at an event or a service can join from their phone.
  const inviteUrl = `${await siteOrigin()}/join/${org.slug}`;
  const [inviteQr, invitePng] = await Promise.all([
    QRCode.toString(inviteUrl, { type: "svg", margin: 1, color: { dark: "#16160c", light: "#ffffff" } }),
    QRCode.toDataURL(inviteUrl, { margin: 2, width: 1024, color: { dark: "#16160c", light: "#ffffff" } }),
  ]);
  const memberCount = everyone.filter((p) => p.role === "member").length;
  const hidden = (
    <>
      <input type="hidden" name="org_slug" value={org.slug} />
      <input type="hidden" name="org_id" value={org.id} />
    </>
  );
  return (
    <div className="stack">
      <Notice ok={ok} error={error} />
      {loadError && (
        <p className="notice error">
          The members list needs a database update. Run supabase/updates/2026-12-profile-questions-and-surveys.sql in the Supabase SQL Editor.
        </p>
      )}
      <div className="block invite-block">
        <div className="invite-main">
          <div>
            <h2 className="h3">Invite people</h2>
            <p className="soft">
              Share this link by email, text or on social media. Anyone who signs in or creates an account from it,
              including with Google, joins {org.name} right away and lands on your community&apos;s page.
            </p>
          </div>
          <CopyLink url={inviteUrl} />
          <ul className="invite-ways soft small">
            <li>Paste the link in your group chat, newsletter or event page.</li>
            <li>Show the QR code on a slide, a flyer or the welcome table.</li>
          </ul>
        </div>
        <figure className="invite-qr">
          <div className="qr" dangerouslySetInnerHTML={{ __html: inviteQr }} />
          <figcaption className="soft small">Scan with a phone camera to join</figcaption>
          <a className="btn ghost small" href={invitePng} download={`${org.slug}-invite-qr.png`}>Download for printing</a>
        </figure>
      </div>
      <div className="block">
        <div className="card-head">
          <div>
            <h2 className="h3">Members</h2>
            <p className="soft small">Anyone who signs up from your pages joins as a member. Ticking a box saves right away.</p>
          </div>
          <div className="row member-counts">
            <span className="pill">{everyone.length} {everyone.length === 1 ? "person" : "people"}</span>
            <span className="pill soon">{memberCount} {memberCount === 1 ? "member" : "members"}</span>
          </div>
        </div>
        <ul className="role-key small">
          <li><b>Community Admin</b><span className="soft">Changes settings and roles.</span></li>
          <li><b>Lead</b><span className="soft">Adds and edits events. Titles are on the <Link href={`/${org.slug}/admin/leads`}>Leads</Link> page.</span></li>
          <li><b>Neither</b><span className="soft">A regular member.</span></li>
        </ul>
        <form className="row member-search" role="search">
          <input name="q" defaultValue={q} placeholder="Search by name or location" aria-label="Search members" style={{ flex: 1 }} />
          <button className="btn small">Search</button>
          {needle && <a href="?" className="small">Clear</a>}
        </form>
        {needle && <p className="soft small">{people.length} found.</p>}
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Name</th><th>Location</th><th>Community Admin</th><th>Lead</th><th>Joined</th><th></th></tr>
            </thead>
            <tbody>
              {people.map((m) => {
                const name = m.display_name ?? "Unnamed member";
                // Owners are admins. You can't change your own checkboxes, so you never lock yourself out.
                const isAdminRow = m.role === "admin" || m.role === "owner";
                const isMe = m.user_id === user.id;
                const editable = isOrgAdmin && !isMe;
                // Your own Lead box works; your own Admin box stays locked so you never remove your own access.
                const leadEditable = isOrgAdmin;
                const rolesForm = `roles-${m.user_id}`;
                const isOrganizer = m.organizer ?? m.role === "organizer";
                return (
                  <tr key={m.user_id}>
                    <td>
                      {/* The Admin and Lead checkboxes in this row save through this form. */}
                      <form id={rolesForm} action={setMemberRoles} hidden>
                        {hidden}
                        <input type="hidden" name="user_id" value={m.user_id} />
                        {/* A locked box is not sent, so keep your own admin access explicitly. */}
                        {isMe && isAdminRow && <input type="hidden" name="is_admin" value="on" />}
                      </form>
                      <MemberName name={name} token={m.share_token} /></td>
                    <td className="small">{m.region ?? <span className="soft">Not answered yet</span>}</td>
                    <td>
                      <AutoSubmitCheckbox form={rolesForm} name="is_admin" defaultChecked={isAdminRow} label={`${name} is a Community Admin`} disabled={!editable} />
                    </td>
                    <td>
                      <AutoSubmitCheckbox form={rolesForm} name="is_organizer" defaultChecked={isOrganizer} label={`${name} is a lead`} disabled={!leadEditable} />
                    </td>
                    <td className="soft small">{m.joined_at ? new Date(m.joined_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : ""}</td>
                    <td>
                      {editable && (
                        <form action={removeTeammate}>
                          {hidden}
                          <input type="hidden" name="user_id" value={m.user_id} />
                          <button className="linkbtn small">Remove</button>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {isOrgAdmin && (
          <form action={addTeamMember} className="form team-add">
            {hidden}
            <label>Add someone to the team by email<input name="email" type="email" required placeholder="They need to have signed in once" /></label>
            <div className="row">
              <label className="inline"><input type="checkbox" name="is_admin" /> Community Admin</label>
              <label className="inline"><input type="checkbox" name="is_organizer" defaultChecked /> Lead</label>
            </div>
            <p><button className="btn small">Add to team</button></p>
          </form>
        )}
      </div>
    </div>
  );
}

// A member's name, linking to their profile card. Admins see the whole card; others see what the member shares.
function MemberName({ name, token }: { name: string; token?: string | null }) {
  return token ? <a href={`/c/${token}`} className="member-name"><strong>{name}</strong></a> : <strong>{name}</strong>;
}
