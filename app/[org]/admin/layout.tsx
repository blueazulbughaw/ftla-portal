import AdminShell from "@/components/manage/AdminShell";
import OrgTheme from "@/components/OrgTheme";
import AdminTabs from "@/components/manage/AdminTabs";
import { manageContext } from "@/lib/manage";
import { HOME_ORG_SLUG } from "@/lib/data";
import { isPlatformOwner } from "@/lib/site-admin";

export const dynamic = "force-dynamic";

export default async function ManageLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const [{ org }, owner] = await Promise.all([manageContext(slug), isPlatformOwner()]);
  return (
    <AdminShell>
    {/* The admin follows the community's own look, so the two match. */}
    <OrgTheme theme={org.theme} addons={org.addons ?? []} />
    <div className="manage">
      {/* No heading here: the community's name is already in the top bar. */}
      <AdminTabs org={org.slug} home={org.slug === HOME_ORG_SLUG} owner={owner} />
      <div className="manage-body">{children}</div>
    </div>
    </AdminShell>
  );
}
