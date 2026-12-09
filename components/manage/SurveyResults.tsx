import Bars from "@/components/manage/Bars";
import type { SurveyQuestion } from "@/lib/details-format";

type Response = { answers: Record<string, string | string[]>; updated_at: string };

/** An event's after-event survey results, for the Attendees report. Answers are anonymous here. */
export default function SurveyResults({ questions, responses, surveyHref }: { questions: SurveyQuestion[]; responses: Response[]; surveyHref?: string }) {
  if (!questions.length) {
    return (
      <div className="block">
        <h3 className="h3">After-event survey</h3>
        <p className="soft small">This event has no survey yet. Add questions under Event Settings → After-event survey.</p>
      </div>
    );
  }
  const tally = (q: SurveyQuestion) => {
    const counts: Record<string, number> = Object.fromEntries((q.options ?? []).map((o) => [o, 0]));
    for (const r of responses) {
      const a = r.answers[q.id];
      for (const v of Array.isArray(a) ? a : a ? [a] : []) counts[v] = (counts[v] ?? 0) + 1;
    }
    return counts;
  };

  return (
    <div className="block">
      <div className="card-head">
        <div>
          <h3 className="h3">After-event survey <span className="count">{responses.length}</span></h3>
          <p className="soft small">{responses.length === 1 ? "1 response" : `${responses.length} responses`}. Names aren&apos;t shown with answers.</p>
        </div>
        {surveyHref && <a className="btn small" href={surveyHref} target="_blank" rel="noopener">Open the survey ↗</a>}
      </div>
      {responses.length === 0 ? (
        <p className="soft small">No answers yet. The survey link shows on the event page and in the attendee hub from the day of the event.</p>
      ) : (
        <div className="grid2">
          {questions.map((q) => {
            const answered = responses.filter((r) => r.answers[q.id]?.length).length;
            if (q.type === "rating") {
              const c = tally(q);
              const total = Object.entries(c).reduce((s, [k, n]) => s + Number(k) * n, 0);
              const avg = answered ? (total / answered).toFixed(1) : "–";
              return (
                <div key={q.id} className="mini">
                  <b>{q.label}</b>
                  <p className="soft small">Average <strong>{avg}</strong> out of 5 · {answered} answered</p>
                  <Bars rows={[5, 4, 3, 2, 1].map((n) => ({ label: `${n} ${n === 1 ? "star" : "stars"}`, value: c[String(n)] ?? 0 }))} />
                </div>
              );
            }
            if (q.type === "choice" || q.type === "multi") {
              const c = tally(q);
              return (
                <div key={q.id} className="mini">
                  <b>{q.label}</b>
                  <p className="soft small">{answered} answered{q.type === "multi" ? " · people could pick more than one" : ""}</p>
                  <Bars rows={Object.entries(c).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)} />
                </div>
              );
            }
            const texts = responses.map((r) => r.answers[q.id]).filter((a): a is string => typeof a === "string" && a.length > 0);
            return (
              <div key={q.id} className="mini">
                <b>{q.label}</b>
                <p className="soft small">{texts.length} answered</p>
                {texts.length === 0 ? <p className="soft small">No written answers yet.</p> : (
                  <div className="stack">{texts.map((t, i) => <p key={i} className="survey-text">{t}</p>)}</div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
