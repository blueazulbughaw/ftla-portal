import ManageSidebar from "@/components/manage/ManageSidebar";
import { sidebarData } from "@/lib/sidebar";

// The admin: the shared left menu (My Community Hub and Admin hub), the page on the right.
export default async function AdminShell({ children }: { children: React.ReactNode }) {
  const side = await sidebarData();
  return (
    <div className="hub admin-shell">
      <ManageSidebar {...side} />
      <div className="hub-main admin-main">{children}</div>
    </div>
  );
}
