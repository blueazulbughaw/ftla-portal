import { cookies } from "next/headers";
import Link from "next/link";
import Icon from "@/components/Icon";
import Hero from "@/components/hub/Hero";
import { ModeChoice } from "@/components/ModeSwitch";
import TextSizeChoice from "@/components/TextSizeChoice";
import { hubContext } from "@/lib/hub-server";
import Notice from "@/components/hub/Notice";
import { MODE_COOKIE, TEXT_COOKIE, userTextSize } from "@/lib/themes";

export const metadata = { title: "My Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  await hubContext("/hub/settings");
  const jar = await cookies();
  return (
    <>
      <Hero kicker="My Community Hub" title="My Settings." intro="How the Community Hub looks and works for you." />
      <div className="hub-body">
        <Notice ok={ok} error={error} />

        <Link href="/hub/settings/notifications" className="card settings-link">
          <span className="card-ico"><Icon name="bell" /></span>
          <span>
            <b>Notifications</b>
            <span className="soft small">Get a banner on your phone or computer when your event posts an announcement.</span>
          </span>
          <Icon name="arrow" size={16} />
        </Link>

        <div className="card">
          <div className="card-head">
            <div>
              <h2 className="h3">Text size</h2>
              <p className="soft small">Make words and buttons bigger on every page. Saved on this device.</p>
            </div>
            <span className="card-ico"><Icon name="book" /></span>
          </div>
          <TextSizeChoice current={userTextSize(jar.get(TEXT_COOKIE)?.value)} />
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h2 className="h3">Appearance</h2>
              <p className="soft small">Light or dark, on every page. Saved on this device.</p>
            </div>
            <span className="card-ico"><Icon name="settings" /></span>
          </div>
          <ModeChoice current={jar.get(MODE_COOKIE)?.value} />
        </div>

        <p className="soft small">How you would like to help is on <Link href="/hub/profile">My profile</Link>, under Involvement.</p>
      </div>
    </>
  );
}
