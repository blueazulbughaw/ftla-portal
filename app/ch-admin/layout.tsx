import { redirect } from "next/navigation";
import SiteAdminSidebar from "@/components/manage/SiteAdminSidebar";
import { getUser, supabaseConfigured } from "@/lib/supabase/server";
import { isSiteAdmin } from "@/lib/site-admin";

export const dynamic = "force-dynamic";
// Never listed by search engines.
export const metadata = { robots: { index: false, follow: false } };

// The Site admin: the platform account runs the Community Hub from here (communities and users),
// without being a member of any community. Same left menu as the member portal, with its own items.
export default async function SiteAdminLayout({ children }: { children: React.ReactNode }) {
  if (!supabaseConfigured()) redirect("/login");
  if (!(await getUser())) redirect("/login?next=/ch-admin");
  if (!(await isSiteAdmin())) redirect("/hub");
  return (
    <div className="hub admin-shell">
      <SiteAdminSidebar />
      <div className="hub-main admin-main">
        <div className="manage site-admin">{children}</div>
      </div>
    </div>
  );
}
