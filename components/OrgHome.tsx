import Link from "next/link";
import EventCard from "@/components/EventCard";
import { formatLong } from "@/lib/events";
import { eventHref, past as pastOf, upcoming as upcomingOf, type FullEvent, type Org } from "@/lib/data";
import { cleanHtml, type Section } from "@/lib/home";
import VideoEmbed from "@/components/VideoEmbed";
import { byLeaderOrder } from "@/lib/leaders";

const Head = ({ s }: { s: Section }) => (
  <>
    {s.label && <p className="label">{s.label}</p>}
    {s.title && <h2 className="h2">{s.title}</h2>}
    {s.body && <p className="soft" style={{ whiteSpace: "pre-line" }}>{s.body}</p>}
  </>
);

/**
 * The big "Access My <Community> Portal" button. Signed-in members go straight to their hub;
 * anyone else signs in (or signs up) first and joins this community on the way.
 */
function PortalButton({ org }: { org: Org }) {
  const href = `/login?org=${org.slug}&next=${encodeURIComponent("/hub/events")}`;
  return (
    <Link href={href} className="portal-btn">
      Access My {org.name} Portal <span aria-hidden="true">→</span>
    </Link>
  );
}

/** A member ticked as Lead, as the homepage shows them. */
/** share_token: opens their profile card. Missing before the 2026-12-leader-cards.sql update. */
export type Leader = { name: string; title: string | null; avatar: string | null; share_token?: string | null };

// An organization's homepage, drawn section by section in the order its team chose.
// `leaders`: the members ticked as Lead, for the Team section (null before its database update).
export default function OrgHome({ org, sections, events, leaders = null }: { org: Org; sections: Section[]; events: FullEvent[]; leaders?: Leader[] | null }) {
  const up = upcomingOf(events);
  const done = pastOf(events);
  const next = up[0];

  return (
    <main>
      {/* No banner on this homepage: the portal button still comes first. */}
      {!sections.some((s) => s.type === "hero" && !s.hidden) && (
        <section className="wrap portal-top"><PortalButton org={org} /></section>
      )}
      {sections.filter((s) => !s.hidden).map((s) => {
        switch (s.type) {
          case "hero":
            return (
              <section key={s.id} className="hero">
                <div className="wrap hero-in">
                  {s.label && <p className="kicker">{s.label}</p>}
                  {org.addons.includes("custom_branding") && org.theme?.logo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={org.theme.logo} alt="" className="org-logo" />
                  )}
                  <h1>{s.title || org.name}</h1>
                  {s.body && <p className="intro" style={{ whiteSpace: "pre-line" }}>{s.body}</p>}
                  <PortalButton org={org} />
                  {s.extra && next && (
                    <Link href={eventHref(next)} className="next-chip">
                      <span className="sq">→</span>
                      <span>
                        <b>Next: {next.event.title}</b>
                        <span className="s">{formatLong(next.event.date)}</span>
                      </span>
                    </Link>
                  )}
                </div>
              </section>
            );
          case "events":
            return (
              <section key={s.id} id="events" className="wrap section">
                <Head s={s} />
                <div className="events">
                  {up.length ? (
                    up.map((e, i) => <EventCard key={e.key} event={e.event} next={i === 0} href={eventHref(e)} />)
                  ) : (
                    <div className="block">New dates coming soon.</div>
                  )}
                </div>
                {s.extra && done.length > 0 && (
                  <details className="past">
                    <summary>Past events ({done.length})</summary>
                    <div className="events">{done.map((e) => <EventCard key={e.key} event={e.event} href={eventHref(e)} />)}</div>
                  </details>
                )}
              </section>
            );
          case "text":
            return (
              <section key={s.id} className="wrap section">
                <div className="block"><Head s={s} /></div>
              </section>
            );
          case "cards":
            return (
              <section key={s.id} className="wrap section">
                <div className="block">
                  <Head s={s} />
                  <ol className="steps">
                    {(s.items ?? []).map((c, i) => (
                      <li key={i}>
                        <span className={`pill ${["t-lament", "t-discern", "t-build", "t-steward"][i % 4]}`}>{c.title}</span>
                        {c.body && <p>{c.body}</p>}
                      </li>
                    ))}
                  </ol>
                </div>
              </section>
            );
          case "links":
            return (
              <section key={s.id} id="connect" className="wrap section">
                <Head s={s} />
                <div className="grid">
                  {(s.items ?? []).map((c, i) =>
                    c.url ? (
                      <a key={i} href={c.url} className="qlink" target={c.url.startsWith("/") ? undefined : "_blank"} rel="noopener">
                        <b>{c.title} →</b>
                        {c.body && <span>{c.body}</span>}
                      </a>
                    ) : (
                      <div key={i} className="qlink"><b>{c.title}</b>{c.body && <span>{c.body}</span>}</div>
                    ),
                  )}
                </div>
              </section>
            );
          case "people": {
            // The members ticked as Lead, with their titles. Names typed by hand only before the database update.
            // City Lead and City Co-Lead first, then Meetup, Communications, Create and Prayer.
            const people = leaders ? byLeaderOrder(leaders, (l) => l.title, (l) => l.name).map((l) => ({ name: l.name, role: l.title, avatar: l.avatar, token: l.share_token ?? null })) : (s.items ?? []).map((l) => ({ name: l.title, role: l.body ?? null, avatar: null, token: null }));
            if (!people.length) return null;
            return (
              <section key={s.id} className="wrap section">
                <Head s={s} />
                <ul className="leaders">
                  {people.map((l, i) => {
                    // Photo, name and title; the card opens the lead's profile card when they have one.
                    const inner = (
                      <>
                        {l.avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={l.avatar} alt="" className="leader-photo" width={88} height={88} />
                        ) : (
                          <span className="leader-photo leader-initials" aria-hidden="true">{l.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</span>
                        )}
                        <b>{l.name}</b>
                        {l.role && <span className="soft small">{l.role}</span>}
                      </>
                    );
                    return <li key={i}>{l.token ? <a href={`/c/${l.token}`} className="leader-card">{inner}</a> : <div className="leader-card">{inner}</div>}</li>;
                  })}
                </ul>
              </section>
            );
          }
          case "donate": {
            // The section's own links; donate links saved in the old settings still show until links are added here.
            const own = (s.items ?? []).filter((x) => x.url).map((x) => ({ label: x.title, url: x.url! }));
            const links = own.length ? own : org.donation_links ?? [];
            if (!links.length) return null;
            return (
              <section key={s.id} className="wrap section">
                <div className="block">
                  <Head s={{ ...s, label: undefined }} />
                  <div className="row">
                    {links.map((d) => (
                      <a key={d.url} className="btn" href={d.url} target="_blank" rel="noopener">{d.label} →</a>
                    ))}
                  </div>
                </div>
              </section>
            );
          }
          case "video":
            if (!s.video) return null;
            return (
              <section key={s.id} className="wrap section">
                <Head s={s} />
                <VideoEmbed url={s.video} title={s.title || "Video"} />
              </section>
            );
          case "html":
            return (
              <section key={s.id} className="wrap section">
                {s.title && <h2 className="h2">{s.title}</h2>}
                <div className="custom-html" dangerouslySetInnerHTML={{ __html: cleanHtml(s.html ?? "") }} />
              </section>
            );
          default:
            return null;
        }
      })}
      <section className="wrap section">
        <p className="soft small">
          {org.website && <><a href={org.website} target="_blank" rel="noopener">Website</a> · </>}
          {org.contact_email && <><a href={`mailto:${org.contact_email}`}>{org.contact_email}</a> · </>}
          Run this organization? <Link href={`/${org.slug}/admin`}>Admin</Link>
        </p>
      </section>
    </main>
  );
}
