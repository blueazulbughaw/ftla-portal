import Link from "next/link";
import { redirect } from "next/navigation";
import DonationFields from "@/components/DonationFields";
import Notice from "@/components/hub/Notice";
import { createOrg } from "@/app/manage/actions";
import { getUser, supabaseConfigured } from "@/lib/supabase/server";
import { BASIC_PLAN } from "@/lib/features";
import { isSiteAdmin } from "@/lib/site-admin";
import SlugField from "@/components/manage/SlugField";

export const metadata = { title: "Start your community" };
export const dynamic = "force-dynamic";

// For community admins: sign up (or sign in), then start your community. You become its admin.
export default async function StartCommunity({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  if (!supabaseConfigured()) redirect("/login");
  if (!(await getUser())) redirect("/login?next=/start");
  // The platform account runs the site; it doesn't start or join communities.
  if (await isSiteAdmin()) {
    return (
      <main className="wrap narrow section">
        <div className="block">
          <h1 className="h2">Start your community</h1>
          <p className="soft">The site admin account doesn&apos;t start communities. A community&apos;s admin signs up with their own account and starts it here.</p>
          <p><Link href="/ch-admin" className="btn">Back to Site admin</Link></p>
        </div>
      </main>
    );
  }
  return (
    <main className="wrap narrow section">
      <form action={createOrg} className="block form">
        <p className="label">For community admins</p>
        <h1 className="h2">Start your community</h1>
        <p className="soft">You&apos;ll be its admin: you can add leads, set up the homepage and events, and invite members. {BASIC_PLAN}</p>
        <Notice error={error} />
        <label>Community name<input name="name" required maxLength={120} placeholder="FaithTech LA" /></label>
        <label>
          Web address
          <SlugField />
        </label>
        <label>About<textarea name="about" rows={3} maxLength={2000} placeholder="Who you are and who your gatherings are for." /></label>
        <label>Website<input name="website" placeholder="https://" /></label>
        <label>Contact email<input name="contact_email" type="email" /></label>
        <label>
          Leaders&apos; email domain <span className="soft small">(optional)</span>
          <input name="leader_email_domain" placeholder="faithtech.com" maxLength={100} />
          <span className="soft small hint">Only members who sign in with an email at this domain (like name@faithtech.com) can be ticked as Lead and shown in Meet our leaders. Leave empty to allow any email.</span>
        </label>
        <DonationFields />
        <p><button className="btn">Start my community</button></p>
      </form>
    </main>
  );
}
