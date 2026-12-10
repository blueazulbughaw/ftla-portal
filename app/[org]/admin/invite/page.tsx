import QRCode from "qrcode";
import { manageContext } from "@/lib/manage";
import { siteOrigin } from "@/lib/site";
import CopyLink from "@/components/manage/CopyLink";

export const metadata = { title: "Invite to Community" };

// The community's invite link, with this site's own address so it works wherever it is pasted.
// Scanning the QR code opens the same link, so people at an event or a service can join from their phone.
export default async function InvitePage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const { org } = await manageContext(slug);
  const inviteUrl = `${await siteOrigin()}/join/${org.slug}`;
  const colors = { dark: "#16160c", light: "#ffffff" };
  const [inviteQr, invitePng] = await Promise.all([
    QRCode.toString(inviteUrl, { type: "svg", margin: 1, color: colors }),
    QRCode.toDataURL(inviteUrl, { margin: 2, width: 1024, color: colors }),
  ]);
  return (
    <div className="stack">
      <div className="block invite-block">
        <div className="invite-main">
          <div>
            <h2 className="h3">Invite people</h2>
            <p className="soft">
              Share this link by email, text or on social media. Anyone who signs in or creates an account from it,
              including with Google, joins {org.name} right away and lands on your community&apos;s page.
            </p>
          </div>
          <CopyLink url={inviteUrl} />
          <ul className="invite-ways soft small">
            <li>Paste the link in your group chat, newsletter or event page.</li>
            <li>Show the QR code on a slide, a flyer or the welcome table.</li>
          </ul>
        </div>
        <figure className="invite-qr">
          <div className="qr" dangerouslySetInnerHTML={{ __html: inviteQr }} />
          <figcaption className="soft small">Scan with a phone camera to join</figcaption>
          <a className="btn ghost small" href={invitePng} download={`${org.slug}-invite-qr.png`}>Download for printing</a>
        </figure>
      </div>
    </div>
  );
}
