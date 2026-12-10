import Link from "next/link";
import Icon from "@/components/Icon";
import Countdown from "@/components/Countdown";
import LinkText from "@/components/LinkText";
import VideoEmbed from "@/components/VideoEmbed";
import { Fragment } from "react";
import { sectionOrder } from "@/lib/event-sections";
import { cleanHtml } from "@/lib/home";
import { formatLong, mapsUrl } from "@/lib/events";
import { eventStartIso } from "@/lib/time";
import { isPastEvent, showsPublicly, todayLA, type FullEvent } from "@/lib/data";
import type { EventPage } from "@/lib/event-page";
import { LiveAgenda, LiveStatus } from "./LiveAgenda";
import ParkingTabs from "./ParkingTabs";
import SlideViewer from "./SlideViewer";

const ext = (u: string) => (/^https?:/i.test(u) ? { target: "_blank", rel: "noopener" } : {});
const listNames = (n: string[]) => (n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`);
const PHASE_CLASS = ["t-lament", "t-discern", "t-build", "t-steward"];

function Head({ id, label, title, lead }: { id?: string; label: string; title: string; lead?: string }) {
  return (
    <header className="ev-head" id={id}>
      <p className="label">{label}</p>
      <h2>{title}</h2>
      {lead && <p className="ev-lead">{lead}</p>}
    </header>
  );
}

/**
 * The full event page, used when an event has page details filled in:
 * a participant hub with quick links, the day, where to go, parking, tracks, how teams build,
 * rules, demos, judging, worship, slides and giving. Each part only shows when it has content.
 */
export default function EventRich({ full, page: pageIn, admin }: { full: FullEvent; page: EventPage; admin: boolean }) {
  const { event, hub, features } = full;
  const has = (f: string) => features.includes(f as never);
  // The hackathon parts only show while Hackathon is on. Worship, slides, giving and the rest show for any event.
  const page: EventPage = has("hackathon")
    ? pageIn
    : { ...pageIn, quickLinks: undefined, trackIntro: undefined, goodLooksLike: undefined, process: undefined, rules: undefined, rulesNote: undefined, submit: undefined, demo: undefined, judging: undefined, people: undefined, hackMedia: undefined };
  // A section shows here only when it's on for the event and ticked for the public page.
  const pub = (f: string) => showsPublicly(full, f as never);
  const past = isPastEvent(full);
  const tips = has("location")
    ? ([
        ["Public transit", hub.gettingHere.transit],
        ["Carpool", hub.gettingHere.carpool],
        ["Rideshare drop-off", hub.gettingHere.rideshare],
      ] as const).filter(([, body]) => body)
    : [];
  const regSteps = pub("registration") ? hub.registration.steps ?? [] : [];
  const parking = pub("parking") ? hub.gettingHere.parking ?? [] : [];
  const meals = pub("food") ? hub.food.meals : [];
  const speakers = pub("speakers") ? hub.speakers ?? [] : [];
  const perks = pub("perks") ? hub.perks : [];
  const activities = pub("activity_forms") ? hub.activities ?? [] : [];
  const sessions = pub("agenda") ? [...hub.sessions].sort((a, b) => a.start.localeCompare(b.start)) : [];
  const hack = pub("hackathon") ? hub.hackathon : undefined;
  const tracks = hack?.tracks ?? [];
  const brand = [full.org.name, ...(full.partners ?? []).map((p) => p.name)].join(" × ");
  const files = (event.artifacts ?? []).filter((a) => !a.adminOnly || admin);
  // Only the Know before you go items the organizers ticked for the public page.
  const onTheDay = (pub("on_the_day") ? hub.onTheDay : []).filter((x) => x.public !== false && x.title !== "Feedback survey" && x.title !== hub.survey?.label);

  const nav = [
    ["know", "Know before you go", onTheDay.length],
    ["day", "The day", sessions.length],
    ["speakers", "Speakers", speakers.length],
    ["food", "Food", meals.length],
    ["where", "Where", event.place || event.address],
    ["parking", "Parking", page.parkingMaps?.length],
    ["tracks", "Tracks", tracks.length],
    ["media", page.hackMedia?.title || "Video", page.hackMedia],
    ["build", page.process?.title ?? "How we build", page.process],
    ["rules", "Rules", page.rules?.length],
    ["demos", "Demos", page.demo || page.submit],
    ["judging", "Judging", page.judging],
    ["people", "Mentors", page.people],
    ["worship", "Worship", page.worship],
    ["slides", "Slides", page.slides?.length],
    ["give", "Give", page.give],
  ].filter(([, , show]) => show) as [string, string, unknown][];
  // The page follows the order saved in the editor; the menu at the top follows it too.
  const order = sectionOrder(full.sectionOrder);
  nav.sort((x, y) => order.indexOf(x[0]) - order.indexOf(y[0]));

  // Each movable section, by key. They render in the order saved in the editor (Page order).
  const blocks: Record<string, React.ReactNode> = {
    know: onTheDay.length > 0 && (
              <section className="ev-sec">
                <Head id="know" label="Know before you go" title="Know before you go" />
                <div className="ev-grid3">
                  {onTheDay.map((o) => (
                    <div key={o.title} className="ev-card"><b>{o.title}</b><p className="soft"><LinkText text={o.body} /></p></div>
                  ))}
                </div>
              </section>
            ),
    day: sessions.length > 0 && (
              <section className="ev-sec">
                <Head id="day" label="The day" title="Agenda" />
                <LiveAgenda date={event.date} sessions={sessions} plainKind={hub.sessionKinds?.[0]} />
              </section>
            ),
    where: (event.place || event.address) && (
              <section className="ev-sec">
                <Head id="where" label="Where" title={event.place || "Location"} />
                <div className="ev-where">
                  <div className="ev-card">
                    {event.address && <p><b>{event.address}</b></p>}
                    {event.time && <p className="soft">{formatLong(event.date)} · {event.time}</p>}
                    {hub.food.included && <p>{hub.food.included}</p>}
                    {page.parkingIntro && <p>{page.parkingIntro} {page.parkingMaps?.length ? <a href="#parking">Parking maps ↓</a> : null}</p>}
                    {event.address && <p><a className="btn small" href={mapsUrl(event.address)} target="_blank" rel="noopener">Open in Google Maps <Icon name="external" size={14} /></a></p>}
                    {tips.map(([title, body]) => <p key={title}><b>{title}:</b> <span className="soft" style={{ whiteSpace: "pre-line" }}>{body}</span></p>)}
                  </div>
                  {event.address && full.showMap !== false && (
                    <iframe
                      className="map ev-map"
                      title={`Map of ${event.place || event.address}`}
                      loading="lazy"
                      src={`https://www.google.com/maps?q=${encodeURIComponent([event.place, event.address].filter(Boolean).join(", "))}&output=embed`}
                    />
                  )}
                  {(page.bring ?? []).length > 0 && (
                    <div className="ev-card">
                      <h3>What to bring</h3>
                      <ul className="ev-checks">{page.bring!.map((b) => <li key={b}>{b}</li>)}</ul>
                    </div>
                  )}
                </div>
              </section>
            ),
    registration: pub("registration") && (
              <section className="ev-sec">
                <Head id="registration" label="Registration" title="Registration and check-in" lead={hub.registration.body} />
                {regSteps.length > 0 && <ul className="ev-checks">{regSteps.map((s) => <li key={s}>{s}</li>)}</ul>}
              </section>
            ),
    park: parking.length > 0 && (
              <section className="ev-sec">
                <Head id="park" label="Parking" title="How to park" />
                <div className="ev-grid3">
                  {parking.map((p) => (
                    <div key={p.name} className="ev-card"><b>{p.name}{p.price ? ` · ${p.price}` : ""}</b><p className="soft"><LinkText text={p.body} /></p></div>
                  ))}
                </div>
              </section>
            ),
    speakers: speakers.length > 0 && (
              <section className="ev-sec">
                <Head id="speakers" label="Speakers" title="Who's speaking" />
                <div className="ev-grid3">
                  {speakers.map((s) => (
                    <div key={s.name} className="ev-card">
                      <b>{s.url ? <a href={s.url} target="_blank" rel="noopener">{s.name}</a> : s.name}</b>
                      {s.title && <p className="soft small">{s.title}</p>}
                      {s.bio && <p className="soft">{s.bio}</p>}
                    </div>
                  ))}
                </div>
              </section>
            ),
    food: meals.length > 0 && (
              <section className="ev-sec">
                <Head id="food" label="Food & drinks" title="What we're eating" />
                <div className="ev-grid3">
                  {meals.map((m) => (
                    <div key={m.time + m.title} className="ev-card"><b>{m.title}</b>{m.time && <p className="soft small">{m.time}</p>}{m.body && <p className="soft"><LinkText text={m.body} /></p>}</div>
                  ))}
                </div>
              </section>
            ),
    perks: perks.length > 0 && (
              <section className="ev-sec">
                <Head id="perks" label="Perks" title="Perks" />
                <div className="ev-grid3">
                  {perks.map((p) => (
                    <div key={p.title} className="ev-card"><b>{p.title}</b><p className="soft"><LinkText text={p.body} /></p></div>
                  ))}
                </div>
              </section>
            ),
    activities: activities.length > 0 && (
              <section className="ev-sec">
                <Head id="activities" label="Sign-ups" title="Sign-ups and forms" />
                <div className="ev-grid3">
                  {activities.map((a) => (
                    <a key={a.url + a.title} href={a.url} target="_blank" rel="noopener" className="ev-card"><b>{a.title} ↗</b>{a.note && <p className="soft">{a.note}</p>}</a>
                  ))}
                </div>
              </section>
            ),
    parking: (page.parkingMaps ?? []).length > 0 && (
              <section className="ev-sec">
                <Head id="parking" label="Parking" title="Where to park" />
                <ParkingTabs maps={page.parkingMaps!} />
              </section>
            ),
    spotlight: page.spotlight && (
              <section className="ev-spot">
                {page.spotlight.eyebrow && <p className="label">{page.spotlight.eyebrow}</p>}
                <h2>{page.spotlight.title}</h2>
                {page.spotlight.body && <p className="ev-lead">{page.spotlight.body}</p>}
                {page.spotlight.stats.length > 0 && (
                  <dl className="ev-stats">
                    {page.spotlight.stats.map((x) => <div key={x.label}><dt>{x.label}</dt><dd>{x.value}</dd></div>)}
                  </dl>
                )}
                {page.spotlight.highlight && <p className="pill dark">{page.spotlight.highlight}</p>}
                {page.spotlight.note && <p className="small soft">{page.spotlight.note}</p>}
              </section>
            ),
    tracks: tracks.length > 0 && (
              <section className="ev-sec">
                <Head id="tracks" label="Pick a track" title={hack?.theme || "Tracks"} lead={page.trackIntro} />
                <div className="ev-tracks">
                  {tracks.map((t, n) => (
                    <article key={t.name} className={`ev-track${n === 0 ? " first" : ""}`}>
                      <p className="label">Track {n + 1}{t.short ? ` · ${t.short}` : ""}</p>
                      <h3>{t.name}</h3>
                      <p>{t.body}</p>
                      {t.url && <a href={t.url} target="_blank" rel="noopener">Open the brief ↗</a>}
                    </article>
                  ))}
                </div>
                {hack?.resourcesUrl && (
                  <div className="ev-cta">
                    <p>{hack.teamSize ? `Teams of ${hack.teamSize}. ` : ""}Each track folder has the brief, test data and how to get started.</p>
                    <a className="btn dark" href={hack.resourcesUrl} target="_blank" rel="noopener">Open the challenge repo ↗</a>
                  </div>
                )}
                {page.goodLooksLike && (
                  <>
                    <h3 className="ev-sub">{page.goodLooksLike.title}</h3>
                    {page.goodLooksLike.note && <p className="soft">{page.goodLooksLike.note}</p>}
                    <div className="ev-grid4">
                      {page.goodLooksLike.items.map((g) => <div key={g.name} className="ev-card"><b>{g.name}</b>{g.body && <p className="soft">{g.body}</p>}</div>)}
                    </div>
                  </>
                )}
              </section>
            ),
    media: page.hackMedia && (
              <section className="ev-sec">
                <Head id="media" label="Hackathon" title={page.hackMedia.title || "Watch"} />
                {page.hackMedia.video && <VideoEmbed url={page.hackMedia.video} title={page.hackMedia.title || "Hackathon video"} />}
                {page.hackMedia.html && <div className="custom-html" dangerouslySetInnerHTML={{ __html: cleanHtml(page.hackMedia.html) }} />}
              </section>
            ),
    build: page.process && (
              <section className="ev-sec">
                <Head id="build" label={page.process.eyebrow || "How we build"} title={page.process.title} lead={page.process.body} />
                <div className="ev-phases">
                  {page.process.phases.map((ph, n) => (
                    <article key={ph.name} className="ev-phase">
                      <header className={PHASE_CLASS[n % 4]}>
                        <h3>{ph.name}</h3>
                        {ph.when && <span>{ph.when}</span>}
                      </header>
                      {ph.tagline && <p className="ev-tagline">{ph.tagline}</p>}
                      {ph.words && <p className="ev-words">{ph.words.join(" · ")}</p>}
                      <ul>{ph.steps.map((x) => <li key={x.name}><b>{x.name}</b>{x.body && <span className="soft"> {x.body}</span>}</li>)}</ul>
                    </article>
                  ))}
                </div>
                {page.process.template && (
                  <div className="ev-template">
                    <p className="label">{page.process.template.label}</p>
                    <p>{page.process.template.text}</p>
                  </div>
                )}
                {(page.process.tips ?? []).length > 0 && (
                  <div className="ev-grid4">
                    {page.process.tips!.map((x) => <div key={x.name} className="ev-card"><b>{x.name}</b>{x.body && <p className="soft">{x.body}</p>}</div>)}
                  </div>
                )}
              </section>
            ),
    rules: (page.rules ?? []).length > 0 && (
              <section className="ev-sec">
                <Head id="rules" label="Build rules" title="The rules" />
                <ol className="ev-rules">
                  {page.rules!.map((r, n) => (
                    <li key={r.name} className={r.key ? "key" : ""}>
                      <span className="ev-num">{String(n + 1).padStart(2, "0")}</span>
                      <b>{r.name}</b>
                      {r.body && <p className="soft">{r.body}</p>}
                    </li>
                  ))}
                </ol>
                {page.rulesNote && <p className="ev-note">{page.rulesNote}</p>}
              </section>
            ),
    demos: (page.demo || page.submit) && (
              <section className="ev-sec">
                <Head id="demos" label="Demos" title={page.demo?.title || "Show us what you made"} lead={page.demo?.body} />
                <div className="ev-where">
                  {page.submit && (
                    <div className="ev-card">
                      <h3>{page.submit.title || "Submit your project"}</h3>
                      {page.submit.body && <p className="soft">{page.submit.body}</p>}
                      <ul className="ev-checks">{page.submit.items.map((x) => <li key={x}>{x}</li>)}</ul>
                      {hack?.submissionUrl && <p><a className="btn dark" href={hack.submissionUrl} target="_blank" rel="noopener">Submit your project ↗</a></p>}
                    </div>
                  )}
                  {page.demo && (
                    <div className="ev-card">
                      <ol className="ev-demo">
                        {page.demo.steps.map((x) => (
                          <li key={x.name} className={x.key ? "key" : ""}>
                            <time>{x.time}</time>
                            <div><b>{x.name}</b>{x.body && <span className="soft"> {x.body}</span>}</div>
                          </li>
                        ))}
                      </ol>
                      {page.demo.tips.length > 0 && <ul className="ev-tips">{page.demo.tips.map((t) => <li key={t} className="pill">{t}</li>)}</ul>}
                    </div>
                  )}
                </div>
                {full.surveyHref && (
                  <a className="ev-feedback" href={full.surveyHref} {...ext(full.surveyHref)}>
                    <span className="label">{hub.survey?.note || "Feedback"}</span>
                    <b>{hub.survey?.label || "How did today go?"} →</b>
                  </a>
                )}
              </section>
            ),
    judging: page.judging && (
              <section className="ev-sec">
                <Head id="judging" label="Judging" title="How judges score" lead={page.judging.body} />
                {page.judging.criteria.length > 0 && (
                  <div className="ev-grid3">
                    {page.judging.criteria.map((c) => (
                      <article key={c.name} className="ev-card">
                        <h3>{c.name}</h3>
                        <p>{c.question}</p>
                        {c.five && <p className="soft small"><b>Scores a 5:</b> {c.five}</p>}
                      </article>
                    ))}
                  </div>
                )}
                {page.judging.honors.length > 0 && (
                  <>
                    <h3 className="ev-sub">Team honors</h3>
                    <div className="ev-grid3">
                      {page.judging.honors.map((h) => (
                        <article key={h.name} className="ev-card ev-honor">
                          {h.label && <p className="label">{h.label}</p>}
                          <h3>{h.name}</h3>
                          <p className="soft">{h.body}</p>
                        </article>
                      ))}
                    </div>
                  </>
                )}
                {page.judging.prize && <p className="ev-note">{page.judging.prize}</p>}
              </section>
            ),
    people: page.people && (
              <section className="ev-sec">
                <Head id="people" label="Mentors and judges" title={page.people.title || "Mentors and judges"} />
                {(
                  <>
                    {(page.people.points ?? []).length > 0 && <ul className="ev-checks">{page.people.points!.map((x) => <li key={x}>{x}</li>)}</ul>}
                    <ul className="ev-people">
                      {page.people.list.map((p) => (
                        <li key={p.name}>
                          <span className="mini-avatar">{p.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
                          <span><b>{p.name}</b><span className="soft small">{p.role}</span></span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            ),
    worship: page.worship && (
              <section className="ev-sec">
                <Head id="worship" label={`Worship${page.worship.time ? ` · ${page.worship.time}` : ""}`} title="Songs" lead={page.worship.body} />
                <ol className="ev-songs">
                  {page.worship.songs.map((x, n) => (
                    <li key={x.title}>
                      <span className="ev-num">{n + 1}</span>
                      <span><b>{x.title}</b>{x.artist && <span className="soft"> · {x.artist}</span>}</span>
                      {x.url && <a href={x.url} target="_blank" rel="noopener">Listen ↗</a>}
                    </li>
                  ))}
                </ol>
              </section>
            ),
    slides: (page.slides ?? []).length > 0 && (
              <section className="ev-sec">
                <Head id="slides" label="Slides" title="The slides from the day" lead="Use the arrow keys, swipe, or jump to a section." />
                <SlideViewer slides={page.slides!} />
              </section>
            ),
    give: <>
      {page.give && (
              <section className="ev-give" id="give">
                {page.give.eyebrow && <p className="label">{page.give.eyebrow}</p>}
                <h2>{page.give.title || `Support ${full.org.name}`}</h2>
                {page.give.body && <p className="ev-lead">{page.give.body}</p>}
                {page.give.levels.length > 0 && (
                  <ul className="ev-levels">
                    {page.give.levels.map((l) => <li key={l.amount}><b>{l.amount}</b><span>{l.body}</span></li>)}
                  </ul>
                )}
                {page.give.url && <a className="btn dark" href={page.give.url} target="_blank" rel="noopener">Give →</a>}
              </section>
            )}
      {!page.give && full.org.is_nonprofit && full.org.donation_links.length > 0 && (
              <section className="ev-give" id="give">
                <h2>Support {full.org.name}</h2>
                <div className="row">
                  {full.org.donation_links.map((d) => <a key={d.url} className="btn dark" href={d.url} target="_blank" rel="noopener">{d.label} →</a>)}
                </div>
              </section>
            )}
    </>,
    next: (page.next ?? []).length > 0 && (
              <section className="ev-sec">
                <Head label="After" title="What comes next" />
                <div className="ev-grid3">
                  {page.next!.map((x) => {
                    const body = (
                      <>
                        {x.label && <p className="label">{x.label}</p>}
                        <b>{x.title}{x.url ? " ↗" : ""}</b>
                        {x.body && <p className="soft">{x.body}</p>}
                      </>
                    );
                    return x.url ? <a key={x.title} className="ev-card" href={x.url} {...ext(x.url)}>{body}</a> : <div key={x.title} className="ev-card">{body}</div>;
                  })}
                </div>
              </section>
            ),
    files: files.length > 0 && (
              <section className="ev-sec">
                <Head label="Files and links" title="Resources" />
                <div className="ev-grid3">
                  {files.map((a) => (
                    <a key={a.url} href={a.url} className="ev-card" target="_blank" rel="noopener">
                      <b>{a.title} ↗ {a.adminOnly && <span className="pill t-discern">Admin</span>}</b>
                      {a.description && <p className="soft">{a.description}</p>}
                    </a>
                  ))}
                </div>
              </section>
            ),
  };

  return (
    <main className="ev">
      {/* Postponed or cancelled: said first, above everything else. */}
      {full.event.status && (
        <div className="wrap status-wrap">
          <p className={`status-banner ${full.event.status}`} role="status">
            <b>{full.event.status === "cancelled" ? "This event has been cancelled." : "This event has been postponed."}</b>
            {full.event.statusNote && <span> {full.event.statusNote}</span>}
          </p>
        </div>
      )}
      <section className="hero ev-hero">
        <div className="wrap hero-in">
          <p className="ev-brand">
            <span>{brand}</span>
            {full.hubEnabled && <span className="pill dark">Participant hub</span>}
          </p>
          <p className="ev-date">{formatLong(event.date)}</p>
          <h1>{event.title}</h1>
          {event.summary && <p className="intro">{event.summary}</p>}
          <p className="ev-venue">
            <Icon name="pin" size={16} /> {event.address ? <a href="#where">{event.place}</a> : event.place}
            {event.time && <span> · {event.time}</span>}
            {event.price && <span> · {event.price}</span>}
          </p>
          <LiveStatus date={event.date} sessions={sessions} />
          {!past && <Countdown to={eventStartIso(event.date, event.time)} />}
          <div className="hero-facts">
            {past && <span className="pill soon dark">This event has ended</span>}
            {full.surveyHref && event.date <= todayLA() && !page.demo && (
              <a className="btn dark" href={full.surveyHref} {...ext(full.surveyHref)}>Take the after-event survey →</a>
            )}
            {event.registerUrl && !past && <a className="btn dark" href={event.registerUrl} target="_blank" rel="noopener">{event.registerLabel ?? "Register"} →</a>}
            {full.hubEnabled && !past && <Link className="btn ghost" href={`/hub/open?event=${encodeURIComponent(full.key)}`} prefetch={false}>Visit my Community Portal</Link>}
          </div>
        </div>
      </section>

      {nav.length > 2 && (
        <nav className="ev-nav" aria-label="On this page">
          <div className="wrap">
            {nav.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
          </div>
        </nav>
      )}

      <div className="wrap ev-body">
        {!full.published && <p className="notice">This event is a draft. Only your team can see it.</p>}

        {(page.quickLinks ?? []).length > 0 && (
          <div className="ev-quick">
            {page.quickLinks!.map((q) => (
              <a key={q.title} href={q.url} {...ext(q.url)}>
                <b>{q.title} <span aria-hidden="true">{q.url.startsWith("#") ? "↓" : "↗"}</span></b>
                {q.body && <span>{q.body}</span>}
              </a>
            ))}
          </div>
        )}

        {event.description && <p className="ev-lead" style={{ whiteSpace: "pre-line" }}>{event.description}</p>}

        {order.map((k) => <Fragment key={k}>{blocks[k]}</Fragment>)}

        <footer className="ev-foot">
          <div>
            <p className="label">Hosted by</p>
            <p><b><Link href={`/${full.org.slug}`}>{full.org.name}</Link></b></p>
            {page.hostAbout && <p className="soft">{page.hostAbout}</p>}
            {(full.hosts ?? []).length > 0 && <p className="soft small">Team: {listNames(full.hosts!)}</p>}
          </div>
          {(full.partners ?? []).length > 0 && (
            <div>
              <p className="label">In partnership with</p>
              {full.partners!.map((p) => <p key={p.name}><b>{p.url ? <a href={p.url} target="_blank" rel="noopener">{p.name}</a> : p.name}</b></p>)}
            </div>
          )}
        </footer>

        <p><Link href={`/${full.org.slug}`}>← All {full.org.name} events</Link></p>
      </div>
    </main>
  );
}
