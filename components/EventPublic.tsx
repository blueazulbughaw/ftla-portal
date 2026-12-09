import Link from "next/link";
import Icon from "@/components/Icon";
import Countdown from "@/components/Countdown";
import { formatLong, mapsUrl } from "@/lib/events";
import { eventStartIso } from "@/lib/time";
import { to12 } from "@/lib/hub";
import { isPastEvent, showsPublicly, todayLA, type FullEvent } from "@/lib/data";
import LinkText from "@/components/LinkText";
import ParkingTabs from "@/components/event/ParkingTabs";
import { getUser, isAdminEmail } from "@/lib/supabase/server";
import EventRich from "@/components/event/EventRich";

/** "Ana", "Ana and Ben", "Ana, Ben and Cy". */
const listNames = (n: string[]) => (n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`);

// The public page for one event. Each section only shows when the event's type has that feature on.
export default async function EventPublic({ full }: { full: FullEvent }) {
  const { event, hub, features } = full;
  const has = (f: string) => features.includes(f as never);
  const user = await getUser();
  const admin = isAdminEmail(user?.email);
  // A cancelled event: only that it was cancelled, and why. Nothing else to read or click.
  if (event.status === "cancelled") {
    return (
      <main className="wrap narrow section stack">
        <div className="block cancelled-page">
          <span className="status-flag cancelled">Cancelled</span>
          <h1 className="h2">{event.title}</h1>
          <p className="soft">{formatLong(event.date)}</p>
          <p className="status-banner cancelled" role="status">
            <b>This event has been cancelled.</b>
            {event.statusNote && <span> {event.statusNote}</span>}
          </p>
          <p><Link href={`/${full.org.slug}`} className="btn">See other {full.org.name} events</Link></p>
        </div>
      </main>
    );
  }
  // Hackathons with Hackathon details filled in get the full layout.
  if (full.page && has("hackathon")) return <EventRich full={full} page={full.page} admin={admin} />;
  // A section shows here only when it's on and ticked for the public page (same rule as the full layout).
  const pub = (f: string) => showsPublicly(full, f as never);
  const know = (pub("on_the_day") ? hub.onTheDay : []).filter((x) => x.public !== false && x.title !== "Feedback survey" && x.title !== hub.survey?.label);
  const regSteps = pub("registration") ? hub.registration.steps ?? [] : [];
  const perks = pub("perks") ? hub.perks : [];
  const past = isPastEvent(full);
  const files = (event.artifacts ?? []).filter((a) => !a.adminOnly || admin);
  const hiddenCount = (event.artifacts ?? []).length - files.length;
  const sessions = [...hub.sessions].sort((a, b) => a.start.localeCompare(b.start));
  const showLocation = has("location") && Boolean(event.place || event.address);
  const tips = has("location")
    ? ([
        ["train", "Public transit", hub.gettingHere.transit],
        ["car", "Carpool", hub.gettingHere.carpool],
        ["car", "Rideshare drop-off", hub.gettingHere.rideshare],
      ] as const).filter(([, , body]) => body)
    : [];
  const parking = pub("parking") ? hub.gettingHere.parking ?? [] : [];
  // Parking maps (set in How to park) show whenever How to park is on and has maps.
  const parkingMaps = has("parking") ? full.page?.parkingMaps ?? [] : [];
  const parkingIntro = has("parking") ? full.page?.parkingIntro : undefined;

  return (
    <main>
      {/* Postponed or cancelled: said first, above everything else. */}
      {full.event.status && (
        <div className="wrap status-wrap">
          <p className={`status-banner ${full.event.status}`} role="status">
            <b>{full.event.status === "cancelled" ? "This event has been cancelled." : "This event has been postponed."}</b>
            {full.event.statusNote && <span> {full.event.statusNote}</span>}
          </p>
        </div>
      )}
      <section className="hero">
        <div className="wrap hero-in">
          <p className="kicker">{full.typeName}</p>
          <h1>{event.title}</h1>
          {event.summary && <p className="intro">{event.summary}</p>}
          <ul className="hero-details">
            <li><Icon name="calendar" /> {formatLong(event.date)}{event.tentative && " (to be confirmed)"}</li>
            {event.time && <li><Icon name="clock" /> {event.time}</li>}
            {event.place && (
              <li>
                <Icon name="pin" />{" "}
                {showLocation && event.address ? <a href="#location">{event.place}</a> : event.place}
              </li>
            )}
            {event.price && <li><Icon name="ticket" /> {event.price}</li>}
          </ul>
          {!past && <Countdown to={eventStartIso(event.date, event.time)} />}
          <div className="hero-facts">
            {event.registerUrl && !past && (
              <a className="btn dark" href={event.registerUrl} target="_blank" rel="noopener">
                {event.registerLabel ?? "Register"} →
              </a>
            )}
            {full.hubEnabled && !past && (
              <Link className="btn ghost" href={`/hub/open?event=${encodeURIComponent(full.key)}`} prefetch={false}>Visit my Community Portal</Link>
            )}
            {past && <span className="pill soon dark">This event has ended</span>}
            {full.surveyHref && event.date <= todayLA() && (
              <a className="btn dark" href={full.surveyHref} {...(full.surveyHref.startsWith("/") ? {} : { target: "_blank", rel: "noopener" })}>
                Take the after-event survey →
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="wrap section stack">
        {!full.published && <p className="notice">This event is a draft. Only your team can see it.</p>}

        {event.description && (
          <div className="block">
            <p className="label">About</p>
            <p style={{ whiteSpace: "pre-line" }}>{event.description}</p>
          </div>
        )}

        {know.length > 0 && (
          <div className="block" id="know">
            <p className="label">Know before you go</p>
            <div className="grid3">
              {know.map((k) => (
                <div key={k.title} className="mini">
                  <b>{k.title}</b>
                  <p className="soft"><LinkText text={k.body} /></p>
                </div>
              ))}
            </div>
          </div>
        )}

        {pub("registration") && (
          <div className="block">
            <p className="label">Registration</p>
            {hub.registration.body && <p>{hub.registration.body}</p>}
            {regSteps.length > 0 && <ul className="bullets">{regSteps.map((s) => <li key={s}>{s}</li>)}</ul>}
          </div>
        )}

        {showLocation && (
          <div className="block" id="location">
            <p className="label">Location</p>
            {event.place && <h2 className="h2">{event.place}</h2>}
            {event.address && (
              <>
                <p>{event.address}</p>
                <p><a className="btn small" href={mapsUrl(event.address)} target="_blank" rel="noopener">Open in Google Maps <Icon name="external" size={14} /></a></p>
                {full.showMap !== false && <iframe
                  className="map"
                  title={`Map of ${event.place || event.address}`}
                  loading="lazy"
                  src={`https://www.google.com/maps?q=${encodeURIComponent([event.place, event.address].filter(Boolean).join(", "))}&output=embed`}
                />}
              </>
            )}
          </div>
        )}

        {(parkingIntro || parkingMaps.length > 0) && (
          <div className="block" id="parking">
            <p className="label">Parking</p>
            <h2 className="h2">Where to park</h2>
            {parkingIntro && <p>{parkingIntro}</p>}
            {parkingMaps.length > 0 && <ParkingTabs maps={parkingMaps} />}
          </div>
        )}

        {(tips.length > 0 || parking.length > 0) && (
          <div className="block">
            <p className="label">How to get there</p>
            {tips.length > 0 && (
              <div className="grid3">
                {tips.map(([icon, title, body]) => (
                  <div key={title} className="mini">
                    <b><Icon name={icon} size={16} /> {title}</b>
                    <p className="soft" style={{ whiteSpace: "pre-line" }}>{body}</p>
                  </div>
                ))}
              </div>
            )}
            {parking.length > 0 && (
              <>
                <h3 className="h3 mt">Parking</h3>
                <div className="grid2">
                  {parking.map((p) => (
                    <div key={p.name} className="mini">
                      <b>{p.name}</b>
                      <p className="soft">{p.price && <strong>{p.price} </strong>}{p.body}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {pub("agenda") && (
          <div className="block" id="agenda">
            <p className="label">The day</p>
            <h2 className="h2">Agenda</h2>
            {sessions.length === 0 ? (
              <p className="soft">The agenda will be posted here soon.</p>
            ) : (
              <ol className="agenda">
                {sessions.map((s) => {
                  const who = s.speakers?.length ? s.speakers.join(", ") : s.speaker;
                  return (
                    <li key={s.id}>
                      <time>{to12(s.start)}{s.end ? `–${to12(s.end)}` : ""}</time>
                      <span>
                        <b>{s.title}</b>
                        {s.kind && <span className="pill small agenda-kind">{s.kind}</span>}
                        {who && <span className="soft"> · {who}</span>}
                        {s.room && <span className="soft"> · {s.room}</span>}
                        {s.description && <span className="soft agenda-desc">{s.description}</span>}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}

        {pub("speakers") && (hub.speakers ?? []).length > 0 && (
          <div className="block" id="speakers">
            <p className="label">Speakers</p>
            <div className="grid3">
              {hub.speakers!.map((sp) => (
                <div key={sp.name} className="mini speaker-card">
                  <b><span className="mini-avatar">{sp.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span> {sp.name}</b>
                  {sp.title && <span className="soft small">{sp.title}</span>}
                  {sp.bio && <p className="soft">{sp.bio}</p>}
                  {sp.url && <a className="cta" href={sp.url} target="_blank" rel="noopener">Profile <Icon name="external" size={14} /></a>}
                </div>
              ))}
            </div>
          </div>
        )}

        {pub("hackathon") && hub.hackathon && hub.hackathon.tracks.length > 0 && (
          <div className="block">
            <p className="label">Hackathon</p>
            <h2 className="h2">{hub.hackathon.theme || "Tracks"}</h2>
            {hub.hackathon.teamSize && <p className="soft">Teams: {hub.hackathon.teamSize}</p>}
            <div className="grid">
              {hub.hackathon.tracks.map((t) => (
                <div key={t.name} className="qlink"><b>{t.name}</b><span>{t.body}</span></div>
              ))}
            </div>
          </div>
        )}

        {perks.length > 0 && (
          <div className="block">
            <p className="label">Perks</p>
            <div className="grid3">
              {perks.map((p) => (
                <div key={p.title} className="mini"><b>{p.title}</b><p className="soft"><LinkText text={p.body} /></p></div>
              ))}
            </div>
          </div>
        )}

        {pub("food") && hub.food.meals.length > 0 && (
          <div className="block">
            <p className="label">Food</p>
            {hub.food.included && <p>{hub.food.included}</p>}
            <ul className="filelist">
              {hub.food.meals.map((m) => <li key={m.title}><b>{m.time}</b> · {m.title}</li>)}
            </ul>
          </div>
        )}

        {pub("activity_forms") && (hub.activities ?? []).length > 0 && (
          <div className="block">
            <p className="label">Get involved</p>
            <h2 className="h2">Activities</h2>
            <div className="grid">
              {hub.activities!.map((a) => (
                <a key={a.url + a.title} href={a.url} className="qlink" target="_blank" rel="noopener">
                  <b>{a.title} →</b>
                  {a.note && <span>{a.note}</span>}
                </a>
              ))}
            </div>
          </div>
        )}

        {full.org.is_nonprofit && full.org.donation_links.length > 0 && (
          <div className="block">
            <p className="label">Support {full.org.name}</p>
            <div className="row">
              {full.org.donation_links.map((d) => (
                <a key={d.url} className="btn" href={d.url} target="_blank" rel="noopener">{d.label} →</a>
              ))}
            </div>
          </div>
        )}

        {(files.length > 0 || hiddenCount > 0) && (
          <div className="block">
            <p className="label">Files and links</p>
            <h2 className="h2">Artifacts</h2>
            <div className="grid">
              {files.map((a) => (
                <a key={a.url} href={a.url} className="qlink" target="_blank" rel="noopener">
                  <b>{a.title} → {a.adminOnly && <span className="pill t-discern">Admin</span>}</b>
                  {a.description && <span>{a.description}</span>}
                </a>
              ))}
            </div>
            {hiddenCount > 0 && !user && <p className="soft"><Link href="/login">Sign in</Link> to see organizer files.</p>}
          </div>
        )}

        <div className="block event-credits">
          {(full.hosts ?? []).length > 0 && (
            <div>
              <p className="label">Hosted by</p>
              <p>{listNames(full.hosts!)}</p>
            </div>
          )}
          <div>
            <p className="label">Brought to you by</p>
            <ul className="credit-orgs">
              <li><Link href={`/${full.org.slug}`}>{full.org.name}</Link></li>
              {(full.partners ?? []).map((p) => (
                <li key={p.name}>{p.url ? <a href={p.url} target="_blank" rel="noopener">{p.name}</a> : p.name}</li>
              ))}
            </ul>
          </div>
        </div>

        <p><Link href={`/${full.org.slug}`}>← All {full.org.name} events</Link></p>
      </div>
    </main>
  );
}
