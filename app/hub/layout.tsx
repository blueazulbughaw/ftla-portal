import ManageSidebar from "@/components/manage/ManageSidebar";
import OrgTheme from "@/components/OrgTheme";
import { hubBasics } from "@/lib/hub-server";
import { sidebarData } from "@/lib/sidebar";

export const dynamic = "force-dynamic";

// The member hub: the shared left menu (My Community Hub and Admin hub), the page on the right.
export default async function HubLayout({ children }: { children: React.ReactNode }) {
  const [{ hubEvents, home }, side] = await Promise.all([hubBasics(), sidebarData()]);
  const themed = hubEvents.find((e) => e.org.slug === home.slug) ?? hubEvents[0];
  return (
    <div className="hub">
      {themed && <OrgTheme theme={themed.org.theme} addons={themed.org.addons} />}
      <ManageSidebar {...side} home={home} />
      <div className="hub-main">{children}</div>
    </div>
  );
}
