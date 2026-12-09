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

// Asked once, the first time someone signs in. They can't use the site until both are answered.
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
  if (profile?.region && profile?.heard_from && (!askGender || profile?.gender)) redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/hub");
  // Answers to questions the organization added (none before its database update is run).
  const { data: extra } = await supabase.from("profiles").select("signup_answers").eq("id", user.id).maybeSingle();
  const answers = (extra?.signup_answers ?? {}) as Record<string, string | string[]>;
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
        <h1 className="h2">A few quick questions before you start</h1>
        <p className="soft">They help us plan events near you, understand how people find us and know who would like to help.</p>
        <Notice error={error} />
        <form action={saveWelcome} className="form">
          <input type="hidden" name="next" value={next} />
          <label>Your name<input name="display_name" defaultValue={suggested} maxLength={80} /></label>
          <SignupFields options={options} values={profile ?? {}} only={["region", "heard_from"]} custom={false} />
          {askGender && (
          <label>
            Are you male or female? <span className="soft small">(required)</span>
            <select name="gender" required defaultValue={profile?.gender ?? ""}>
              <option value="" disabled>Choose one</option>
              {GENDERS.map((g) => <option key={g}>{g}</option>)}
            </select>
          </label>
          )}
          <SignupFields options={options} values={profile ?? {}} answers={answers} only={["work"]} />
          <ServeFields serve={profile?.serve ?? []} contact={profile?.contact_to_volunteer ?? false} />
          <p><button className="btn">Continue</button></p>
        </form>
      </div>
    </main>
  );
}
