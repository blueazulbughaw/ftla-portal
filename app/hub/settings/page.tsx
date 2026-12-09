import { cookies } from "next/headers";
import Icon from "@/components/Icon";
import Hero from "@/components/hub/Hero";
import { ModeChoice } from "@/components/ModeSwitch";
import { hubContext } from "@/lib/hub-server";
import Notice from "@/components/hub/Notice";
import Link from "next/link";
import { MODE_COOKIE } from "@/lib/themes";

export const metadata = { title: "My Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  await hubContext("/hub/settings");
  const current = (await cookies()).get(MODE_COOKIE)?.value;
  return (
    <>
      <Hero kicker="My Community Hub" title="My Settings." intro="How the Community Hub looks and works for you." />
      <div className="hub-body">
        <Notice ok={ok} error={error} />
        <p className="soft small">How you would like to help is now on <Link href="/hub/profile">My profile</Link>, under Community involvement.</p>


        <div className="card">
          <div className="card-head">
            <div>
              <h2 className="h3">Appearance</h2>
              <p className="soft small">Light or dark, on every page. Saved on this device.</p>
            </div>
            <span className="card-ico"><Icon name="settings" /></span>
          </div>
          <ModeChoice current={current} />
        </div>
      </div>
    </>
  );
}
