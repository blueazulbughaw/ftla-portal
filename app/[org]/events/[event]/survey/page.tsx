import Link from "next/link";
import { notFound } from "next/navigation";
import OrgTheme from "@/components/OrgTheme";
import Notice from "@/components/hub/Notice";
import { findEventBySlugs, todayLA } from "@/lib/data";
import { formatLong } from "@/lib/events";
import { createClient, getUser } from "@/lib/supabase/server";
import { submitSurvey } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "After-event survey", robots: { index: false } };

// The after-event survey for one event. It opens on the day of the event. One response per person,
// which they can change later.
export default async function SurveyPage({ params, searchParams }: { params: Promise<{ org: string; event: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ org, event: slug }, { ok, error }] = await Promise.all([params, searchParams]);
  const full = await findEventBySlugs(org, slug);
  if (!full?.fromDb || !full.surveyQuestions?.length) notFound();
  const { event, surveyQuestions: questions } = full;
  const here = `/${org}/events/${slug}/survey`;
  const user = await getUser();
  const open = event.date <= todayLA();

  let saved: Record<string, string | string[]> = {};
  if (user && open) {
    const supabase = await createClient();
    const { data } = await supabase.from("event_survey_responses").select("answers").eq("event_id", full.key).eq("user_id", user.id).maybeSingle();
    saved = (data?.answers ?? {}) as typeof saved;
  }
  const has = (id: string, v: string) => (Array.isArray(saved[id]) ? (saved[id] as string[]).includes(v) : saved[id] === v);

  return (
    <>
      <OrgTheme theme={full.org.theme} addons={full.org.addons} />
      <main className="wrap narrow section">
        <div className="block">
          <p className="label">After-event survey</p>
          <h1 className="h2">{event.title}</h1>
          <p className="soft">{formatLong(event.date)} · Thank you for coming. Your answers help us plan the next one.</p>
          {ok && <p className="notice" role="status">Thank you! Your answers are saved. You can change them here any time.</p>}
          <Notice error={error} />

          {!open ? (
            <p className="notice">The survey opens on {formatLong(event.date)}, the day of the event.</p>
          ) : !user ? (
            <p><Link className="btn" href={`/login?org=${org}&next=${encodeURIComponent(here)}`}>Sign in to take the survey</Link></p>
          ) : (
            <form action={submitSurvey} className="form survey">
              <input type="hidden" name="org" value={org} />
              <input type="hidden" name="event" value={slug} />
              {questions.map((q) => (
                <fieldset key={q.id} className="survey-q">
                  <legend><b>{q.label}</b>{q.required && <span className="soft small"> (required)</span>}</legend>
                  {q.type === "rating" && (
                    <div className="rating" role="radiogroup" aria-label={q.label}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <label key={n}>
                          <input type="radio" name={q.id} value={n} required={q.required} defaultChecked={has(q.id, String(n))} />
                          <span>{n}</span>
                        </label>
                      ))}
                      <span className="soft small">1 = poor, 5 = excellent</span>
                    </div>
                  )}
                  {(q.type === "choice" || q.type === "multi") &&
                    q.options!.map((o) => (
                      <label key={o} className="inline">
                        <input type={q.type === "choice" ? "radio" : "checkbox"} name={q.id} value={o} required={q.required && q.type === "choice"} defaultChecked={has(q.id, o)} /> {o}
                      </label>
                    ))}
                  {q.type === "text" && <textarea name={q.id} rows={3} maxLength={2000} required={q.required} defaultValue={typeof saved[q.id] === "string" ? (saved[q.id] as string) : ""} />}
                </fieldset>
              ))}
              <p><button className="btn">{Object.keys(saved).length ? "Update my answers" : "Send my answers"}</button></p>
            </form>
          )}
          <p><Link href={`/${org}/events/${slug}`}>← Back to the event</Link></p>
        </div>
      </main>
    </>
  );
}
