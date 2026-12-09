import { redirect } from "next/navigation";
import DonationFields from "@/components/DonationFields";
import Notice from "@/components/hub/Notice";
import { createOrg } from "@/app/manage/actions";
import { getUser, supabaseConfigured } from "@/lib/supabase/server";
import { BASIC_PLAN } from "@/lib/features";
import { isSiteAdmin } from "@/lib/site-admin";
import SlugField from "@/components/manage/SlugField";

export const metadata = { title: "Start an organization" };
export const dynamic = "force-dynamic";

export default async function NewOrg({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  if (!supabaseConfigured()) redirect("/login");
  if (!(await getUser())) redirect("/login?next=/ch-admin/new");
  // The Site admin layout already lets only site admins in.
  return (
    <form action={createOrg} className="block form narrow-form">
        <h2 className="h3">Start a community</h2>
        <p className="soft">{BASIC_PLAN}</p>
        <Notice error={error} />
        <label>Organization name<input name="name" required maxLength={120} placeholder="FaithTech LA" /></label>
        <label>
          Community leader&apos;s email
          <input name="leader_email" type="email" required placeholder="leader@faithtech.com" />
          <span className="soft small hint">They become the community&apos;s admin and run it from here on. They need to have signed in to the site once. You won&apos;t be a member of it.</span>
        </label>
        <label>
          Web address
          <SlugField />
        </label>
        <label>About<textarea name="about" rows={3} maxLength={2000} placeholder="Who you are and who your events are for." /></label>
        <label>Website<input name="website" placeholder="https://" /></label>
        <label>Contact email<input name="contact_email" type="email" /></label>
        <label>
          Leaders' email domain <span className="soft small">(optional)</span>
          <input name="leader_email_domain" placeholder="faithtech.com" maxLength={100} />
          <span className="soft small hint">Only members who sign in with an email at this domain (like name@faithtech.com) can be ticked as Lead and shown in Meet our leaders. Leave empty to allow any email.</span>
        </label>
        <DonationFields />
        <button className="btn">Create organization</button>
      </form>
  );
}
