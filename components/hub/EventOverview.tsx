import Link from "next/link";
import Icon from "@/components/Icon";
import Checklist from "@/components/hub/Checklist";
import LinkText from "@/components/LinkText";
import { SetupNotice } from "@/components/hub/Notice";
import { dismissAnnouncement } from "@/app/hub/actions";
import { eventLink } from "@/lib/hub-tabs";
import { hubContext, displayName } from "@/lib/hub-server";
import { formatLong, mapsUrl } from "@/lib/events";

// An event's Overview tab in the hub: announcements, the checklist, key facts and shortcuts.
export default async function EventOverview({ eventKey: key }: { eventKey: string }) {
  const { supabase, user, profile, needsSetup, event, eventKey, hub, publicHref, features } = await hubContext(`/hub/events/${key}`, key);
  const has = (f: string) => features.includes(f as never);

  // Announcements for this event that you haven't dismissed.
  let announcements: { id: string; title: string; body: string; publish_at: string }[] = [];
  let savedCount = 0;
  let mealsSaved = false;
  if (!needsSetup) {
    const { data: meals } = await supabase.from("event_meal_prefs").select("prefs").eq("user_id", user.id).eq("event_key", eventKey).maybeSingle();
    mealsSaved = Boolean(meals);
    const [{ data: ann }, { data: dismissed }, { count }] = await Promise.all([
      supabase
        .from("announcements")
        .select("id,title,body,publish_at")
        .eq("event_slug", eventKey)
        .eq("active", true)
        .eq("archived", false)
        .lte("publish_at", new Date().toISOString())
        .order("publish_at", { ascending: false }),
      supabase.from("announcement_dismissals").select("announcement_id").eq("user_id", user.id),
      supabase.from("saved_sessions").select("*", { count: "exact", head: true }).eq("user_id", user.id).eq("event_slug", eventKey),
    ]);
    const gone = new Set((dismissed ?? []).map((d) => d.announcement_id));
    announcements = (ann ?? []).filter((a) => !gone.has(a.id));
    savedCount = count ?? 0;
  }

  const autoDone = [
    ...(mealsSaved ? ["meals"] : []),
    ...(savedCount > 0 ? ["schedule"] : []),
  ];

  // Only the shortcuts this event's type has switched on.
  const essentials = [
    { feature: "activity_forms", href: "/hub/experience/activities", icon: "message" as const, title: "Activities", body: "Sign-ups and forms for this event." },
    { feature: "connect_cards", href: "/hub/profile", icon: "card" as const, title: "My connect card", body: "Your QR card for meeting people." },
    { feature: "connect_cards", href: "/hub/contacts", icon: "users" as const, title: "People I met", body: "Contacts you saved from their cards." },
    { feature: "registration", href: "/hub/experience/registration", icon: "ticket" as const, title: "My ticket", body: "Registration and check-in details." },
    { feature: "location", href: "/hub/experience/getting-here", icon: "pin" as const, title: "Getting there", body: "Parking, transit and directions." },
    { feature: "on_the_day", href: "/hub/experience/on-the-day", icon: "wifi" as const, title: "Know before you go", body: "Parking, what to bring and what to expect." },
    { feature: "perks", href: "/hub/experience/perks", icon: "gift" as const, title: "Perks", body: "Credits, offers and giveaways." },
  ].filter((e) => has(e.feature)).slice(0, 4).map((e) => ({ ...e, href: eventLink(eventKey, e.href) }));
  const checklist = hub.checklist.map((c) => (c.external || !c.href ? c : { ...c, href: eventLink(eventKey, c.href) }));

  return (
    <>
      <div className="hub-body">
        <p className="soft">Hi {displayName(profile, user.email).split(" ")[0]}, your day starts here.</p>
        {needsSetup && <SetupNotice />}

        {has("announcements") && <div className="card">
          <div className="card-head">
            <div>
              <h2 className="h3">Announcements</h2>
              <p className="soft small">Updates from the organizers.</p>
            </div>
            <span className="card-ico"><Icon name="bell" /></span>
          </div>
          {announcements.length === 0 ? (
            <p className="soft">You&apos;re all caught up. No new announcements.</p>
          ) : (
            <ul className="ann-list">
              {announcements.map((a) => (
                <li key={a.id}>
                  <div>
                    <b>{a.title}</b>
                    {a.body && <p>{a.body}</p>}
                  </div>
                  <form action={dismissAnnouncement}>
                    <input type="hidden" name="id" value={a.id} />
                    <button className="btn ghost small">Dismiss</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>}

        {has("on_the_day") && hub.onTheDay.length > 0 && (
          <div className="card">
            <div className="card-head">
              <div>
                <h2 className="h3">Know before you go</h2>
                <p className="soft small">From the organizers.</p>
              </div>
              <span className="card-ico"><Icon name="calendar" /></span>
            </div>
            <ul className="know-list">
              {hub.onTheDay.map((c) => (
                <li key={c.title}>
                  <b>{c.title}</b>
                  {c.body && <p className="soft"><LinkText text={c.body} /></p>}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="hub-2col">
          <Checklist eventSlug={eventKey} items={checklist} autoDone={autoDone} />

          <div className="card event-card">
            <div className="event-card-top">
              <p className="label">{event.label}</p>
              <h2>{event.title}</h2>
            </div>
            <ul className="facts">
              <li><Icon name="calendar" /> {formatLong(event.date)}</li>
              <li><Icon name="coffee" /> {event.time}</li>
              <li>
                <Icon name="pin" />
                <div>
                  {event.place}
                  {event.address && (
                    <>
                      <span className="soft small"> {event.address}</span>
                      <a className="cta" href={mapsUrl(event.address)} target="_blank" rel="noopener">
                        Open directions <Icon name="external" size={14} />
                      </a>
                    </>
                  )}
                </div>
              </li>
            </ul>
            {hub.theme && (
              <div className="theme">
                <Icon name="users" size={28} />
                <div>
                  <b>{hub.theme}</b>
                  <p className="soft small">{hub.themeBody}</p>
                </div>
              </div>
            )}
            <Link className="cta" href={publicHref}>Public event page <Icon name="arrow" size={14} /></Link>
          </div>
        </div>

        {essentials.length > 0 && <section>
          <h2 className="h3">Event essentials</h2>
          <p className="soft small">Quick access to what you need most.</p>
          <div className="ess-tiles">
            {essentials.map((e) => (
              <Link key={e.href} href={e.href} className="ess-tile">
                <span className="card-ico"><Icon name={e.icon} /></span>
                <div>
                  <b>{e.title}</b>
                  <p className="soft small">{e.body}</p>
                </div>
                <Icon name="arrow" size={16} />
              </Link>
            ))}
          </div>
        </section>}
      </div>
    </>
  );
}
