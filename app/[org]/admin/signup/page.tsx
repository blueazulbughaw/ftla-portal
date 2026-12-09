import { notFound } from "next/navigation";
import SignupBuilder from "@/components/manage/SignupBuilder";
import Notice from "@/components/hub/Notice";
import { saveSignupQuestions } from "@/app/manage/actions";
import { manageContext } from "@/lib/manage";
import { HOME_ORG_SLUG } from "@/lib/data";
import { signupOptions } from "@/lib/signup";

// The questions everyone answers the first time they sign in, built like a Google Form.
// They belong to the whole site, so only FaithTech LA's admin has this page.
export default async function SignupQuestions({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ org: slug }, { ok, error }] = await Promise.all([params, searchParams]);
  if (slug !== HOME_ORG_SLUG) notFound();
  const { supabase, org, isOrgAdmin } = await manageContext(slug);
  const options = await signupOptions(supabase);
  return (
    <form action={saveSignupQuestions} className="block form" data-warn-unsaved>
      <input type="hidden" name="org_slug" value={org.slug} />
      <input type="hidden" name="org_id" value={org.id} />
      <h2 className="h3">Sign-up questions</h2>
      <p className="soft small">
        Everyone answers these questions the first time they sign in, and can change their answers on My profile.
        Build them like a Google Form: reword the built-in questions, add your own and choose how people answer. Each organization sees its members&apos; answers under Members &gt; Demographics.
      </p>
      <Notice ok={ok} error={error} />
      {!isOrgAdmin && <p className="notice">Only admins can change these.</p>}
      <SignupBuilder initial={options} disabled={!isOrgAdmin} />
      <p className="soft small">Renaming or removing a choice or question doesn&apos;t change answers people already gave.</p>
      <p><button className="btn" disabled={!isOrgAdmin}>Save questions</button></p>
    </form>
  );
}
