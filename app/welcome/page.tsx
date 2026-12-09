import { redirect } from "next/navigation";
import Notice from "@/components/hub/Notice";
import { saveWelcome } from "@/app/hub/actions";
import { createClient, getUser, supabaseConfigured } from "@/lib/supabase/server";
import { signupOptions } from "@/lib/signup";
import ServeFields from "@/components/ServeFields";
import WorkFields from "@/components/WorkFields";
import { GENDERS } from "@/lib/gender";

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
  const suggested = (profile?.display_name as string | null) || (user.user_metadata?.full_name as string | undefined) || "";

  return (
    <main className="wrap narrow section">
      <div className="block">
        <p className="label">Welcome to FaithTech LA</p>
        <h1 className="h2">A few quick questions before you start</h1>
        <p className="soft">They help us plan events near you, understand how people find us and know who would like to help.</p>
        <Notice error={error} />
        <form action={saveWelcome} className="form">
          <input type="hidden" name="next" value={next} />
          <label>Your name<input name="display_name" defaultValue={suggested} maxLength={80} /></label>
          <label>
            Where in the LA area are you? <span className="soft small">(required)</span>
            <select name="region" required defaultValue={profile?.region ?? ""}>
              <option value="" disabled>Choose one</option>
              {options.regions.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <label>
            How did you hear about FaithTech? <span className="soft small">(required)</span>
            <select name="heard_from" required defaultValue={profile?.heard_from ?? ""}>
              <option value="" disabled>Choose one</option>
              {options.sources.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          {askGender && (
          <label>
            Are you male or female? <span className="soft small">(required)</span>
            <select name="gender" required defaultValue={profile?.gender ?? ""}>
              <option value="" disabled>Choose one</option>
              {GENDERS.map((g) => <option key={g}>{g}</option>)}
            </select>
          </label>
          )}
          <WorkFields options={options.work} value={profile?.work ?? []} />
          <ServeFields serve={profile?.serve ?? []} contact={profile?.contact_to_volunteer ?? false} />
          <p><button className="btn">Continue</button></p>
        </form>
      </div>
    </main>
  );
}
