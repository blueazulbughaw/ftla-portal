import { notFound, redirect } from "next/navigation";
import OrgHome from "@/components/OrgHome";
import OrgTheme from "@/components/OrgTheme";
import { HOME_ORG_SLUG, allEvents, getOrg } from "@/lib/data";
import { homeSections } from "@/lib/home";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";
import type { Leader } from "@/components/OrgHome";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ org: string }> }) {
  const org = await getOrg((await params).org);
  return org ? { title: org.name, description: org.about } : {};
}

// An organization's homepage. Its team builds it from sections in the admin (Homepage).
export default async function OrgPage({ params }: { params: Promise<{ org: string }> }) {
  const slug = (await params).org;
  const org = await getOrg(slug);
  if (!org) {
    if (slug === "faithtech-la") redirect(`/${HOME_ORG_SLUG}`);
    notFound();
  }
  const events = await allEvents({ orgSlug: slug });
  // Meet our leaders: the members ticked as Lead. Null before its database update, so typed names still show.
  let leaders: Leader[] | null = null;
  if (supabaseConfigured()) {
    const { data, error } = await (await createClient()).rpc("org_leaders", { org_slug: slug });
    if (!error) leaders = (data ?? []) as Leader[];
  }
  return (
    <>
      <OrgTheme theme={org.theme} addons={org.addons} />
      <OrgHome org={org} sections={homeSections(org)} events={events} leaders={leaders} />
    </>
  );
}
