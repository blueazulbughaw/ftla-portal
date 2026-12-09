import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import Avatar from "@/components/hub/Avatar";
import { saveContact } from "@/app/hub/actions";
import { loadCard } from "@/lib/card";
import { getUser, supabaseConfigured } from "@/lib/supabase/server";

export const metadata = { title: "Contact card", robots: { index: false } };
export const dynamic = "force-dynamic";

// Someone's contact card: what people see after scanning a QR code or clicking a name on the Members page.
// Admins of the person's organization see everything; everyone else sees only what the person chose to share.
export default async function ShareCard({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!supabaseConfigured() || !/^[a-z0-9]{10,64}$/i.test(token)) notFound();
  const { card, full } = await loadCard(token);
  if (!card) notFound();
  const user = await getUser();
  const isMe = user?.id === card.id;
  const helps = card.serve ?? [];

  return (
    <main className="wrap narrow section">
      <div className="block share-card">
        <p className="label">FaithTech LA contact card</p>
        {full && !isMe && <p className="notice small">Admin view: you see everything on this profile, including what isn&apos;t shared with other members.</p>}
        <div className="who-row">
          <Avatar name={card.display_name} url={card.avatar_url} size={72} />
          <div>
            <h1 className="h2">{card.display_name ?? "A FaithTech LA attendee"}</h1>
            {card.headline && <p className="soft">{card.headline}</p>}
            {card.region && <p className="soft small"><Icon name="pin" size={14} /> {card.region}</p>}
          </div>
        </div>
        {([["What I do", card.work], ["Skills", card.skills], ["Interests", card.interests]] as const).map(([label, list]) =>
          Array.isArray(list) && list.length > 0 ? (
            <div key={label} className="card-tags">
              <p className="label">{label}</p>
              <ul className="tags">{list.map((t) => <li key={t} className="pill">{t}</li>)}</ul>
            </div>
          ) : null,
        )}
        {(helps.length > 0 || card.contact_to_volunteer) && (
          <div className="card-tags">
            <p className="label">Can help with</p>
            <ul className="tags">
              {card.contact_to_volunteer && <li className="pill t-build">Open to volunteering</li>}
              {helps.map((t) => <li key={t} className="pill">{t}</li>)}
            </ul>
          </div>
        )}
        <ul className="facts">
          {card.contact_email && <li><Icon name="message" /> <a href={`mailto:${card.contact_email}`}>{card.contact_email}</a></li>}
          {card.phone && <li><Icon name="user" /> <a href={`tel:${card.phone}`}>{card.phone}</a></li>}
          {card.linkedin_url && <li><Icon name="briefcase" /> <a href={card.linkedin_url} target="_blank" rel="noopener">LinkedIn</a></li>}
          {card.website_url && <li><Icon name="external" /> <a href={card.website_url} target="_blank" rel="noopener">{card.website_url.replace(/^https?:\/\//, "")}</a></li>}
        </ul>
        <div className="row">
          {isMe ? (
            <p className="notice">This is how your card looks to others. <Link href="/hub/profile">Edit what you share</Link>.</p>
          ) : (
            <form action={saveContact}>
              <input type="hidden" name="token" value={token} />
              <button className="btn">{user ? "Save to my contacts" : "Sign in to save this contact"}</button>
            </form>
          )}
          <a className="btn ghost" href={`/c/${token}/vcard`} download>Save as vCard</a>
        </div>
      </div>
    </main>
  );
}
