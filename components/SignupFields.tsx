import { LEAD_WORK } from "./WorkFields";
import type { BuiltinKey, CustomQuestion, SignupAnswers, SignupOptions } from "@/lib/signup-shared";

const Req = () => <span className="soft small">(required)</span>;

/** One question with fixed choices, as a dropdown or as a list of round buttons. */
function Choice({ name, label, style, options, value, required, after }: { name: string; label: string; style: "dropdown" | "radio"; options: string[]; value: string; required: boolean; after?: string }) {
  // Keep an answer someone gave before, even if an admin has since removed that choice.
  const list = value && value !== after && !options.includes(value) ? [...options, value] : options;
  if (style === "radio") {
    return (
      <fieldset className="choice-q">
        <legend>{label} {required && <Req />}</legend>
        <div className="choice-list">
          {list.map((o) => (
            <label key={o} className="choice">
              <input type="radio" name={name} value={o} defaultChecked={value === o} required={required} /> <span>{o}</span>
            </label>
          ))}
          {after && (
            <>
              <hr className="choice-line" />
              <label className="choice">
                <input type="radio" name={name} value={after} defaultChecked={value === after} /> <span>{after}</span>
              </label>
            </>
          )}
        </div>
      </fieldset>
    );
  }
  return (
    <label>
      <span>{label} {required && <Req />}</span>
      <select name={name} required={required} defaultValue={value}>
        <option value="" disabled={required}>Choose one</option>
        {list.map((o) => <option key={o} value={o}>{o}</option>)}
        {after && (
          <>
            <option disabled value="__line__">──────────</option>
            <option value={after}>{after}</option>
          </>
        )}
      </select>
    </label>
  );
}

/** A question an organization added, shown the way it was built: short answer, paragraph, dropdown, one choice or any. */
function Custom({ q, value }: { q: CustomQuestion; value?: string | string[] }) {
  const name = `q_${q.id}`;
  const one = typeof value === "string" ? value : "";
  const many = Array.isArray(value) ? value : [];
  const help = q.help && <span className="soft small hint">{q.help}</span>;
  const asked = <input type="hidden" name={`${name}__asked`} value="1" />;
  if (q.type === "short" || q.type === "long") {
    return (
      <label>
        <span>{q.label} {q.required && <Req />}</span>
        {asked}
        {q.type === "short" ? <input name={name} defaultValue={one} required={q.required} maxLength={300} /> : <textarea name={name} defaultValue={one} required={q.required} rows={4} maxLength={2000} />}
        {help}
      </label>
    );
  }
  if (q.type === "dropdown" || q.type === "radio") {
    return (
      <div className="custom-q">
        {asked}
        <Choice name={name} label={q.label} style={q.type === "radio" ? "radio" : "dropdown"} options={q.options} value={one} required={q.required} />
        {help}
      </div>
    );
  }
  return (
    <fieldset className="choice-q">
      <legend>{q.label} {q.required ? <Req /> : <span className="soft small">(pick any)</span>}</legend>
      {asked}
      <div className="choice-list">
        {q.options.map((o) => (
          <label key={o} className="choice">
            <input type="checkbox" name={name} value={o} defaultChecked={many.includes(o)} /> <span>{o}</span>
          </label>
        ))}
      </div>
      {help}
    </fieldset>
  );
}

/**
 * The sign-up questions, built by admins under Sign-up questions. Shared by Welcome and My Profile.
 * `only` picks which built-in questions to show here; the added questions follow when `custom` is on.
 */
export default function SignupFields({
  options,
  values,
  answers = {},
  only = ["region", "heard_from", "work"],
  custom = true,
  required = true,
}: {
  options: SignupOptions;
  values: { region?: string | null; heard_from?: string | null; work?: string[] | null };
  answers?: SignupAnswers;
  only?: BuiltinKey[];
  custom?: boolean;
  required?: boolean;
}) {
  const b = options.builtin;
  return (
    <>
      {only.includes("region") && <Choice name="region" label={b.region.label} style={b.region.style} options={options.regions} value={values.region ?? ""} required={required} />}
      {only.includes("heard_from") && <Choice name="heard_from" label={b.heard_from.label} style={b.heard_from.style} options={options.sources} value={values.heard_from ?? ""} required={required} />}
      {only.includes("work") && <Choice name="work" label={b.work.label} style={b.work.style} options={options.work.filter((o) => o !== LEAD_WORK)} value={values.work?.[0] ?? ""} required={false} after={LEAD_WORK} />}
      {custom && options.custom.map((q) => <Custom key={q.id} q={q} value={answers[q.id]} />)}
    </>
  );
}
