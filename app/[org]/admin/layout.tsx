import Link from "next/link";
import AdminShell from "@/components/manage/AdminShell";
import OrgTheme from "@/components/OrgTheme";
import AdminTabs from "@/components/manage/AdminTabs";
import { manageContext } from "@/lib/manage";
import { HOME_ORG_SLUG } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function ManageLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const { org, role } = await manageContext(slug);
  return (
    <AdminShell>
    {/* The admin follows the community's own look, so the two match. */}
    <OrgTheme theme={org.theme} addons={org.addons ?? []} />
    <div className="manage">
      <div className="manage-head">
        <div>
          <p className="label">Admin · {role === "owner" ? "admin" : role === "organizer" ? "lead" : role}</p>
          <h1 className="h2">{org.name}</h1>
        </div>
        <Link href={`/${org.slug}`} className="btn ghost small">View homepage</Link>
      </div>
      <AdminTabs org={org.slug} home={org.slug === HOME_ORG_SLUG} />
      <div className="manage-body">{children}</div>
    </div>
    </AdminShell>
  );
}
