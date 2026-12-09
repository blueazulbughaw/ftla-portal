import Icon, { type AnyIcon } from "@/components/Icon";
import LinkText from "@/components/LinkText";
import Notice, { SetupNotice } from "@/components/hub/Notice";
import { saveMealPrefs } from "@/app/hub/actions";
import { hubContext } from "@/lib/hub-server";
import { MEAL_OPTIONS } from "@/lib/hub";
import { formatLong, mapsUrl } from "@/lib/events";
import { EXPERIENCE_TABS } from "@/lib/hub-tabs";

/**
 * The detail cards on an event's hub page (getting here, food, on the day...). Each tab passes
 * the sections it shows; a section only appears when the event has its feature switched on.
 */
export default async function EventSections({ eventKey, sections, ok, error }: { eventKey: string; sections: string[]; ok?: string; error?: string }) {
  const { supabase, user, profile, needsSetup, event, hub, features } = await hubContext(`/hub/events/${eventKey}`, eventKey);
  const on = EXPERIENCE_TABS.filter((t) => !t.feature || features.includes(t.feature)).map((t) => t.slug);
  const show = (s: string) => sections.includes(s) && on.includes(s);
  const label = (s: string) => EXPERIENCE_TABS.find((t) => t.slug === s)?.label ?? s;
  // Meal preferences are kept per event. Until they pick some, their last choice is filled in.
  let mealPrefs: string[] = profile?.meal_prefs ?? [];
  let mealsSaved = false;
  if (show("food") && !needsSetup) {
    const { data } = await supabase.from("event_meal_prefs").select("prefs").eq("user_id", user.id).eq("event_key", eventKey).maybeSingle();
    if (data) {
      mealPrefs = data.prefs as string[];
      mealsSaved = true;
    }
  }

  return (
    <div className="hub-body">
        <Notice ok={ok} error={error} />

        {show("registration") && (
          <Card title={label("registration")} sub={`Your ticket and check-in for ${event.title}.`} icon="ticket">
            <div className="callout">
              <Icon name="ticket" />
              <div>
                <b>{formatLong(event.date)} · {event.time}</b>
                <p className="soft">{hub.registration.body}</p>
              </div>
            </div>
            {hub.registration.steps && (
              <ol className="steps-list">
                {hub.registration.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
            )}
            {event.registerUrl && (
              <p><a className="btn" href={event.registerUrl} target="_blank" rel="noopener">{event.registerLabel ?? "Register"} <Icon name="external" size={16} /></a></p>
            )}
          </Card>
        )}

        {show("getting-here") && (
          <Card title={label("getting-here")} sub={`Venue address and directions for ${event.title}.`} icon="pin">
            <div className="callout">
              <Icon name="pin" />
              <div>
                <b>{event.place}</b>
                {event.address && <p className="soft">{event.address}</p>}
                {event.address && (
                  <a className="cta" href={mapsUrl(event.address)} target="_blank" rel="noopener">Open Google Maps <Icon name="external" size={14} /></a>
                )}
              </div>
            </div>
            {event.address && (
              <iframe
                className="map"
                title={`Map of ${event.place}`}
                loading="lazy"
                src={`https://www.google.com/maps?q=${encodeURIComponent(`${event.place}, ${event.address}`)}&output=embed`}
              />
            )}
            <div className="grid3">
              {hub.gettingHere.transit && <Mini icon="train" title="Transit" body={hub.gettingHere.transit} />}
              {hub.gettingHere.carpool && <Mini icon="car" title="Carpool" body={hub.gettingHere.carpool} />}
              {hub.gettingHere.rideshare && <Mini icon="car" title="Rideshare" body={hub.gettingHere.rideshare} />}
            </div>
            {hub.gettingHere.parking && (
              <>
                <h3 className="h3 mt">Parking</h3>
                <p className="soft small">Options near {event.place}.</p>
                <div className="grid2">
                  {hub.gettingHere.parking.map((p) => (
                    <div key={p.name} className="mini">
                      <b>{p.name}</b>
                      <p className="soft">{p.price && <strong>{p.price} </strong>}{p.body}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        )}

        {show("speakers") && (
          <Card title={label("speakers")} sub={`Who is speaking at ${event.title}.`} icon="users">
            {(hub.speakers ?? []).length === 0 ? (
              <p className="soft">Speakers will be announced here.</p>
            ) : (
              <div className="grid3">
                {hub.speakers!.map((sp) => (
                  <div key={sp.name} className="mini">
                    <b><span className="mini-avatar">{sp.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span> {sp.name}</b>
                    {sp.title && <span className="soft small">{sp.title}</span>}
                    {sp.bio && <p className="soft">{sp.bio}</p>}
                    {sp.url && <a className="cta" href={sp.url} target="_blank" rel="noopener">Profile <Icon name="external" size={14} /></a>}
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {show("hackathon") && (
          <Card title={label("hackathon")} sub={hub.hackathon?.theme || "Tracks, teams, rules and how to submit."} icon="laptop">
            {hub.hackathon?.teamSize && (
              <div className="callout"><Icon name="users" /><p><b>Teams:</b> {hub.hackathon.teamSize}</p></div>
            )}
            {(hub.hackathon?.tracks ?? []).length > 0 ? (
              <div className="grid3">
                {hub.hackathon!.tracks.map((t) => (
                  <div key={t.name} className="mini"><b>{t.name}</b><p className="soft">{t.body}</p></div>
                ))}
              </div>
            ) : (
              <p className="soft">Tracks will be posted here.</p>
            )}
            <div className="grid2">
              {hub.hackathon?.rules && hub.hackathon.rules.length > 0 && (
                <div className="mini"><b>Rules</b><ul className="bullets">{hub.hackathon.rules.map((r) => <li key={r}>{r}</li>)}</ul></div>
              )}
              {hub.hackathon?.judging && hub.hackathon.judging.length > 0 && (
                <div className="mini"><b>Judging</b><ul className="bullets">{hub.hackathon.judging.map((r) => <li key={r}>{r}</li>)}</ul></div>
              )}
            </div>
            <div className="row">
              {hub.hackathon?.submissionUrl && <a className="btn" href={hub.hackathon.submissionUrl} target="_blank" rel="noopener">Submit your project <Icon name="external" size={16} /></a>}
              {hub.hackathon?.resourcesUrl && <a className="btn ghost" href={hub.hackathon.resourcesUrl} target="_blank" rel="noopener">Resources <Icon name="external" size={16} /></a>}
            </div>
          </Card>
        )}

        {show("food") && (
          <Card title={label("food")} sub="Meal information for your event day." icon="food">
            {hub.food.included && (
              <div className="callout"><Icon name="food" /><p>{hub.food.included}</p></div>
            )}
            <div className="grid2">
              <div className="stack-sm">
                {hub.food.meals.length === 0 && <p className="soft">Meal details will be posted here.</p>}
                {hub.food.meals.map((m) => (
                  <div key={m.title} className="mini">
                    <b><Icon name="coffee" size={16} /> {m.time} · {m.title}</b>
                    <p className="soft">{m.body}</p>
                  </div>
                ))}
              </div>
              <form action={saveMealPrefs} className="mini">
                <input type="hidden" name="back" value={`/hub/events/${eventKey}/food`} />
                <input type="hidden" name="event_key" value={eventKey} />
                <b>Meal preferences for {event.title}</b>
                <p className="soft small">Select all that apply for this event. This stays private to your account and the organizers, and helps plan the food.{!mealsSaved && mealPrefs.length > 0 ? " Filled in from your last event. Press Save to keep them." : ""}</p>
                {needsSetup && <SetupNotice />}
                <div className="chips">
                  {MEAL_OPTIONS.map((m) => (
                    <label key={m} className="chip check">
                      <input type="checkbox" name="meal" value={m} defaultChecked={mealPrefs.includes(m)} />
                      {m}
                    </label>
                  ))}
                </div>
                <button className="btn wide" disabled={needsSetup}>Save preferences</button>
              </form>
            </div>
          </Card>
        )}

        {show("perks") && (
          hub.perks.length === 0 ? (
            <Card title={label("perks")} sub="Credits, offers and giveaways." icon="gift">
              <p className="soft">No perks have been posted for this event yet.</p>
            </Card>
          ) : (
            <div className="grid2">
              {hub.perks.map((p) => (
                <div key={p.title} className="card">
                  <span className="card-ico"><Icon name="gift" /></span>
                  <h2 className="h3">{p.title}</h2>
                  {p.stats && (
                    <dl className="stats">
                      {p.stats.map((s) => (
                        <div key={s.label}><dt>{s.value}</dt><dd className="soft">{s.label}</dd></div>
                      ))}
                    </dl>
                  )}
                  <p className="soft">{p.body}</p>
                  {p.steps && (
                    <>
                      <b>How to claim</b>
                      <ul className="bullets">{p.steps.map((s) => <li key={s}>{s}</li>)}</ul>
                    </>
                  )}
                  {p.link && <a className="cta" href={p.link.url} target="_blank" rel="noopener">{p.link.label} <Icon name="external" size={14} /></a>}
                </div>
              ))}
            </div>
          )
        )}

        {show("on-the-day") && (
          <Card title="Know before you go" sub={`What to know for ${formatLong(event.date)}.`} icon="calendar">
            {hub.onTheDay.length === 0 ? (
              <p className="soft">Details will be posted here closer to the event.</p>
            ) : (
              <div className="grid3">
                {hub.onTheDay.map((c) => (
                  <div key={c.title} className="mini">
                    <b>{c.icon && <Icon name={c.icon} size={18} />} {c.title}</b>
                    {c.body && <p className="soft"><LinkText text={c.body} /></p>}
                    {c.items && <ul className="bullets">{c.items.map((i) => <li key={i}>{i}</li>)}</ul>}
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {show("activities") && (
          <Card title={label("activities")} sub={`Sign-ups and forms for ${event.title}.`} icon="message">
            {(hub.activities ?? []).length === 0 ? (
              <p className="soft">No activities have been posted yet. Check back closer to the event.</p>
            ) : (
              <div className="grid3">
                {hub.activities!.map((a) => (
                  <div key={a.url + a.title} className="mini">
                    <b><Icon name="message" size={18} /> {a.title}</b>
                    {a.note && <p className="soft">{a.note}</p>}
                    <a className="cta" href={a.url} target="_blank" rel="noopener">Open form <Icon name="external" size={14} /></a>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
    </div>
  );
}

function Card({ title, sub, icon, children }: { title: string; sub: string; icon: AnyIcon; children: React.ReactNode }) {
  return (
    <div className="card">
      <div className="card-head">
        <div>
          <h2 className="h3">{title}</h2>
          <p className="soft small">{sub}</p>
        </div>
        <span className="card-ico"><Icon name={icon} /></span>
      </div>
      {children}
    </div>
  );
}

function Mini({ icon, title, body }: { icon: AnyIcon; title: string; body: string }) {
  return (
    <div className="mini">
      <b><Icon name={icon} size={18} /> {title}</b>
      <p className="soft">{body}</p>
    </div>
  );
}
