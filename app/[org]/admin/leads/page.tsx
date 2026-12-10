import Link from "next/link";
import { byLeaderOrder } from "@/lib/leaders";
import Notice from "@/components/hub/Notice";
import { addMemberTitle, deleteMemberTitle, renameMemberTitle, setMemberTitle } from "@/app/manage/actions";
import { titleList } from "@/lib/titles";
import AutoSaveInput from "@/components/manage/AutoSaveInput";
import TitlePicker from "@/components/manage/TitlePicker";
import { manageContext } from "@/lib/manage";

export const metadata = { title: "Leads" };

type Person = { user_id: string; role: string; display_name: string | null; share_token?: string | null; title?: string | null; organizer?: boolean | null };

// Everyone ticked as Lead on the Members page, each with their title. Leads with a title
// show first, with it, in the member directory.
export default async function Leads({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ org: slug }, { ok, error }] = await Promise.all([params, searchParams]);
  const { supabase, org, isOrgAdmin } = await manageContext(slug);
  const { data } = await supabase.rpc("org_people", { o: org.id });
  const everyone = (data ?? []) as Person[];
  const leads = byLeaderOrder(everyone.filter((p) => p.organizer ?? p.role === "organizer"), (p) => p.title, (p) => p.display_name);
  // The dropdown's choices: this organization's list, plus any title still in use.
  const savedTitles = (org as { lead_titles?: string[] | null }).lead_titles;
  const titleChoices = titleList(savedTitles, everyone.map((p) => p.title));
  const used = (t: string) => everyone.filter((p) => p.title === t).length;
  // Before its SQL is run, the list can't be saved.
  const canSaveList = "lead_titles" in org;
  const hidden = (
    <>
      <input type="hidden" name="org_slug" value={org.slug} />
      <input type="hidden" name="org_id" value={org.id} />
    </>
  );

  return (
    <div className="stack">
      <Notice ok={ok} error={error} />
      <div className="block">
        <h2 className="h3">Leads</h2>
        <p className="soft small">
          Everyone ticked as Lead on the <Link href={`/${org.slug}/admin/community`}>Members</Link> page.
          {isOrgAdmin ? " Pick a title beside each name; it saves right away." : ""} Leads with a title show first, with their title, in the member directory.
        </p>
        {leads.length === 0 ? (
          <p className="soft">No leads yet. Tick Lead next to someone on the <Link href={`/${org.slug}/admin/community`}>Members</Link> page.</p>
        ) : (
          <ul className="lead-list">
            {leads.map((m) => {
              const name = m.display_name ?? "Unnamed member";
              return (
                <li key={m.user_id}>
                  {m.share_token ? <a href={`/c/${m.share_token}`} className="member-name"><strong>{name}</strong></a> : <strong>{name}</strong>}
                  {isOrgAdmin ? (
                    <TitlePicker
                      action={setMemberTitle}
                      value={m.title ?? ""}
                      titles={titleChoices}
                      name={name}
                      hidden={<>{hidden}<input type="hidden" name="user_id" value={m.user_id} /></>}
                    />
                  ) : m.title ? (
                    <span className="pill small">{m.title}</span>
                  ) : (
                    <span className="soft small">No title yet</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {isOrgAdmin && (
        <div className="block">
          <h2 className="h3">Title choices</h2>
          <p className="soft small">The choices in the title dropdown. Edit a name and it saves by itself when you click away or press Enter; every lead who has it changes too. Type a new title in the last box to add it. Delete takes the title off the list and off anyone who has it.</p>
          {!canSaveList && <p className="notice small">Run <code>supabase/updates/2026-12-lead-titles.sql</code> in the Supabase SQL Editor to edit this list.</p>}
          <ul className="title-list">
            {titleChoices.map((t) => {
              const n = used(t);
              return (
                <li key={t}>
                  <form action={renameMemberTitle} className="title-edit">
                    {hidden}
                    <input type="hidden" name="old_title" value={t} />
                    <AutoSaveInput name="new_title" defaultValue={t} maxLength={60} required label={`Edit ${t}`} />
                    <span className="soft small">{n ? `${n} ${n === 1 ? "lead" : "leads"}` : "Not used"}</span>
                    <button className="linkbtn small danger" formAction={deleteMemberTitle} formNoValidate>Delete</button>
                  </form>
                </li>
              );
            })}
          </ul>
          <form action={addMemberTitle} className="title-edit add">
            {hidden}
            <AutoSaveInput name="new_title" defaultValue="" maxLength={60} label="New title" placeholder="Add a title, like Worship Lead" />
          </form>
        </div>
      )}
    </div>
  );
}
