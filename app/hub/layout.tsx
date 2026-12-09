import Sidebar from "@/components/hub/Sidebar";
import OrgTheme from "@/components/OrgTheme";
import { hubBasics } from "@/lib/hub-server";

export const dynamic = "force-dynamic";

// The member hub: a sidebar on the left, the page on the right.
export default async function HubLayout({ children }: { children: React.ReactNode }) {
  const { hubEvents, home, adminHref } = await hubBasics();
  const themed = hubEvents.find((e) => e.org.slug === home.slug) ?? hubEvents[0];
  return (
    <div className="hub">
      {themed && <OrgTheme theme={themed.org.theme} addons={themed.org.addons} />}
      <Sidebar home={home} adminHref={adminHref} />
      <div className="hub-main">{children}</div>
    </div>
  );
}
