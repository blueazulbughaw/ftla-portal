import { redirect } from "next/navigation";
import AdminShell from "@/components/manage/AdminShell";
import SiteAdminTabs from "@/components/manage/SiteAdminTabs";
import { getUser, supabaseConfigured } from "@/lib/supabase/server";
import { isSiteAdmin } from "@/lib/site-admin";

export const dynamic = "force-dynamic";
// Never listed by search engines.
export const metadata = { robots: { index: false, follow: false } };

// The Site admin: the platform account runs every community and user from here,
// without being a member of any community.
export default async function SiteAdminLayout({ children }: { children: React.ReactNode }) {
  if (!supabaseConfigured()) redirect("/login");
  if (!(await getUser())) redirect("/login?next=/ch-admin");
  if (!(await isSiteAdmin())) redirect("/hub");
  return (
    <AdminShell>
      <div className="manage">
        <div className="block">
          <p className="label">Site admin</p>
          <h1 className="h2">Community Hub</h1>
          <SiteAdminTabs />
        </div>
        {children}
      </div>
    </AdminShell>
  );
}
