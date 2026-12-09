import { redirect } from "next/navigation";
import SiteAdminTabs from "@/components/manage/SiteAdminTabs";
import { SignOut } from "@/components/manage/ManageSidebar";
import { getUser, supabaseConfigured } from "@/lib/supabase/server";
import { isSiteAdmin } from "@/lib/site-admin";

export const dynamic = "force-dynamic";
// Never listed by search engines.
export const metadata = { robots: { index: false, follow: false } };

// The Site admin: the platform account runs the Community Hub from here (communities and users),
// without being a member of any community and without the member hub.
export default async function SiteAdminLayout({ children }: { children: React.ReactNode }) {
  if (!supabaseConfigured()) redirect("/login");
  if (!(await getUser())) redirect("/login?next=/ch-admin");
  if (!(await isSiteAdmin())) redirect("/hub");
  return (
    <main className="wrap section site-admin">
      <div className="block">
        <div className="card-head">
          <div>
            <p className="label">Site admin</p>
            <h1 className="h2">Community Hub</h1>
          </div>
          <SignOut />
        </div>
        <SiteAdminTabs />
      </div>
      {children}
    </main>
  );
}
