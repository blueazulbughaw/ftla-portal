import Notice from "@/components/hub/Notice";
import AutoSaveInput from "@/components/manage/AutoSaveInput";
import { deleteType, saveType } from "@/app/manage/actions";
import { manageContext } from "@/lib/manage";
import type { FeatureKey } from "@/lib/features";

type Type = { id: string; name: string; features: FeatureKey[] };

// A plain list of event types. Renaming saves by itself (on leaving the box or Enter);
// each has a Delete beside it, and new ones are added at the bottom.
export default async function Types({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ org: slug }, { ok, error }] = await Promise.all([params, searchParams]);
  const { supabase, org } = await manageContext(slug);
  const { data } = await supabase.from("event_types").select("id,name,features").eq("org_id", org.id).order("name");
  const types = (data ?? []) as Type[];
  const hidden = (
    <>
      <input type="hidden" name="org_slug" value={org.slug} />
      <input type="hidden" name="org_id" value={org.id} />
    </>
  );
  return (
    <div className="block">
      <h2 className="h3">Event types</h2>
      <p className="soft small">Labels for your events, like Meetup or Social. Click a name to rename it; it saves when you click away or press Enter.</p>
      <Notice ok={ok} error={error} />
      <ul className="type-list">
        {types.length === 0 && <li className="soft small">No event types yet.</li>}
        {types.map((t) => (
          <li key={t.id}>
            <form action={saveType} className="type-row">
              {hidden}
              <input type="hidden" name="type_id" value={t.id} />
              <AutoSaveInput name="name" required maxLength={60} defaultValue={t.name} label={`Name of ${t.name}`} />
            </form>
            <form action={deleteType}>
              <input type="hidden" name="org_slug" value={org.slug} />
              <input type="hidden" name="type_id" value={t.id} />
              <button className="linkbtn small" aria-label={`Delete ${t.name}`}>Delete</button>
            </form>
          </li>
        ))}
      </ul>
      <form action={saveType} className="type-row type-add">
        {hidden}
        <input name="name" required maxLength={60} placeholder="New event type, like Prayer night" aria-label="New event type" />
        <button className="btn small">+ Add</button>
      </form>
    </div>
  );
}
