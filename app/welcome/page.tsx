import { safePath } from "@/lib/safe-path";
import { redirect } from "next/navigation";
import Notice from "@/components/hub/Notice";
import { saveWelcome } from "@/app/hub/actions";
import { createClient, getUser, supabaseConfigured } from "@/lib/supabase/server";
import { signupOptions } from "@/lib/signup";
import ServeFields from "@/components/ServeFields";
import SignupFields from "@/components/SignupFields";
import { GENDERS } from "@/lib/gender";
import { HOME_ORG_SLUG } from "@/lib/data";
import { orgFromPath } from "@/lib/slugs";

export const metadata = { title: "Welcome", robots: { index: false } };
export const dynamic = "force-dynamic";

// Asked once, the first time someone signs in. Only their name and region are required;
// the rest is optional here and can be answered any time later in My Profile.
export default async function Welcome({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next = "/hub", error } = await searchParams;
  if (!supabaseConfigured()) redirect("/");
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/welcome")}`);
  const supabase = await createClient();
  const [{ data: loaded, error: loadError }, options] = await Promise.all([
    supabase.from("profiles").select("display_name,region,heard_from,gender,work,serve,contact_to_volunteer").eq("id", user.id).maybeSingle(),
    signupOptions(supabase),
  ]);
  // Before the gender and member-reporting updates are run, load what exists and don't ask for gender.
  type P = { display_name?: string | null; region?: string | null; heard_from?: string | null; gender?: string | null; work?: string[] | null; serve?: string[] | null; contact_to_volunteer?: boolean | null };
  const askGender = !loadError;
  const profile: P | null = loadError
    ? (await supabase.from("profiles").select("display_name,region,heard_from").eq("id", user.id).maybeSingle()).data
    : loaded;
  if (profile?.region) redirect(safePath(next));
  // Welcome them to the community they are joining: the one whose page they're headed to,
  // else the first one they belong to, else the home community.
  let orgSlug = orgFromPath(next.split("?")[0]);
  if (!orgSlug) {
    const { data: m } = await supabase.from("org_members").select("organizations(slug)").eq("user_id", user.id).limit(1).maybeSingle();
    orgSlug = (m as unknown as { organizations: { slug: string } | null } | null)?.organizations?.slug ?? HOME_ORG_SLUG;
  }
  const { data: community } = await supabase.from("organizations").select("name").eq("slug", orgSlug).maybeSingle();
  const communityName = (community?.name as string | undefined) ?? "FaithTech LA";
  const suggested = (profile?.display_name as string | null) || (user.user_metadata?.full_name as string | undefined) || "";

  return (
    <main className="wrap narrow section">
      <div className="block">
        <p className="label">Welcome to {communityName}</p>
        <h1 className="h2">Two quick questions before you start</h1>
        <p className="soft">They help us plan events near you. Everything else is optional, and you can change it any time in My Profile.</p>
        <Notice error={error} />
        <form action={saveWelcome} className="form">
          <input type="hidden" name="next" value={next} />
          <label>
            <span>Your name <span className="soft small">(required)</span></span>
            <input name="display_name" defaultValue={suggested} maxLength={80} autoComplete="name" required />
          </label>
          <SignupFields options={options} values={profile ?? {}} only={["region"]} custom={false} />
          <details className="welcome-more">
            <summary>Tell us a bit more (optional)</summary>
            <div className="form">
              <SignupFields options={options} values={profile ?? {}} only={["heard_from"]} custom={false} required={false} />
              {askGender && (
                <label>
                  Are you male or female? <span className="soft small">(optional)</span>
                  <select name="gender" defaultValue={profile?.gender ?? ""}>
                    <option value="">Prefer not to say</option>
                    {GENDERS.map((g) => <option key={g}>{g}</option>)}
                  </select>
                </label>
              )}
              <SignupFields options={options} values={profile ?? {}} only={["work"]} custom={false} />
              <ServeFields serve={profile?.serve ?? []} contact={profile?.contact_to_volunteer ?? false} />
            </div>
          </details>
          <p><button className="btn">Continue</button></p>
        </form>
      </div>
    </main>
  );
}
