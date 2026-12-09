import Link from "next/link";
import Hero from "@/components/hub/Hero";
import NotificationsPanel from "@/components/NotificationsPanel";
import { hubContext } from "@/lib/hub-server";

export const metadata = { title: "Notifications" };

// My Settings → Notifications: turn push notifications on for this device and send a test.
export default async function NotificationsPage() {
  await hubContext("/hub/settings/notifications");
  return (
    <>
      <Hero kicker="My Settings" title="Notifications." intro="A banner on your phone or computer when an event you're going to posts an announcement." />
      <div className="hub-body">
        <div className="card">
          <NotificationsPanel />
        </div>
        <p className="soft small">
          Turn notifications on once on each phone or computer you use. On iPhone, install the app first (Share, then Add to Home Screen).{" "}
          <Link href="/hub/settings">Back to My Settings</Link>
        </p>
      </div>
    </>
  );
}
