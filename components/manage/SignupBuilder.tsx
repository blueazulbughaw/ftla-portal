"use client";

import { useState } from "react";
import { CHOICE_TYPES, QUESTION_TYPES, type BuiltinKey, type BuiltinStyle, type CustomQuestion, type QuestionType, type SignupOptions } from "@/lib/signup-shared";

type Lists = { regions: string[]; sources: string[]; work: string[] };
const LIST_OF: Record<BuiltinKey, keyof Lists> = { region: "regions", heard_from: "sources", work: "work" };

/** The choices of one question: one box per choice, with move and remove buttons, like Google Forms. */
function Choices({ items, onChange, round }: { items: string[]; onChange: (v: string[]) => void; round: boolean }) {
  const move = (i: number, d: number) => {
    const n = [...items];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    onChange(n);
  };
  return (
    <div className="sb-choices">
      {items.map((c, i) => (
        <div key={i} className="sb-choice">
          <span className={`sb-mark ${round ? "round" : ""}`} aria-hidden="true" />
          <input value={c} aria-label={`Choice ${i + 1}`} maxLength={80} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
          <button type="button" className="icon-btn" aria-label={`Move choice ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
          <button type="button" className="icon-btn" aria-label={`Move choice ${i + 1} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
          <button type="button" className="icon-btn" aria-label={`Remove choice ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      <button type="button" className="btn small ghost-plain" onClick={() => onChange([...items, ""])}>+ Add a choice</button>
    </div>
  );
}

/** Two buttons side by side, for "how should people answer". */
function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="sb-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={value === o.value ? "on" : ""} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Sign-up questions, built like a Google Form. The three built-in questions keep their choices
 * (they feed Demographics) and can be reworded and shown as a dropdown or as buttons. Added questions
 * can be a short answer, a paragraph, a dropdown, pick one or pick any, and can be required.
 */
export default function SignupBuilder({ initial, disabled }: { initial: SignupOptions; disabled?: boolean }) {
  const [lists, setLists] = useState<Lists>({ regions: initial.regions, sources: initial.sources, work: initial.work });
  const [builtin, setBuiltin] = useState<Record<BuiltinKey, BuiltinStyle>>(initial.builtin);
  const [custom, setCustom] = useState<CustomQuestion[]>(initial.custom);

  const setQ = (i: number, q: Partial<CustomQuestion>) => setCustom(custom.map((x, j) => (j === i ? { ...x, ...q } : x)));
  const moveQ = (i: number, d: number) => {
    const n = [...custom];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    setCustom(n);
  };
  const addQ = () => setCustom([...custom, { id: `q${Date.now().toString(36)}`, label: "", type: "radio", options: ["", ""], required: false }]);

  const json = JSON.stringify({ ...lists, builtin, custom: custom.map((q) => ({ ...q, options: q.options.filter((o) => o.trim()) })) });

  const builtinCard = (k: BuiltinKey, note?: string) => (
    <section key={k} className="card sb-card">
      <div className="sb-top">
        <span className="pill">Built in</span>
        <span className="soft small">Required. Shows on Demographics.</span>
      </div>
      <label>
        Question
        <input value={builtin[k].label} maxLength={200} onChange={(e) => setBuiltin({ ...builtin, [k]: { ...builtin[k], label: e.target.value } })} />
      </label>
      <div>
        <span className="rows-label">People answer with</span>
        <Seg
          label="People answer with"
          value={builtin[k].style}
          onChange={(style) => setBuiltin({ ...builtin, [k]: { ...builtin[k], style } })}
          options={[
            { value: "dropdown", label: "▾ Dropdown" },
            { value: "radio", label: "◉ Buttons (pick one)" },
          ]}
        />
      </div>
      <Choices items={lists[LIST_OF[k]]} round={builtin[k].style === "radio"} onChange={(v) => setLists({ ...lists, [LIST_OF[k]]: v })} />
      {note && <p className="soft small">{note}</p>}
    </section>
  );

  return (
    <fieldset className="sb" disabled={disabled}>
      <legend className="sr-only">Sign-up questions</legend>
      <input type="hidden" name="questions_json" value={json} />
      {builtinCard("region")}
      {builtinCard("heard_from")}
      {builtinCard("work", "“FaithTech Lead” is always the last choice, under a line.")}
      <section className="card sb-card sb-locked">
        <div className="sb-top">
          <span className="pill">Built in</span>
          <span className="soft small">Required. Can&apos;t be changed.</span>
        </div>
        <b>Are you male or female?</b>
        <p className="soft small">Male or Female. Only your team sees the answers, on Demographics.</p>
      </section>

      {custom.map((q, i) => {
        const choice = CHOICE_TYPES.includes(q.type);
        return (
          <section key={q.id} className="card sb-card sb-custom">
            <div className="sb-top">
              <b>Question {i + 5}</b>
              <span className="group-tools">
                <button type="button" className="icon-btn" aria-label="Move question up" disabled={i === 0} onClick={() => moveQ(i, -1)}>↑</button>
                <button type="button" className="icon-btn" aria-label="Move question down" disabled={i === custom.length - 1} onClick={() => moveQ(i, 1)}>↓</button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Remove question"
                  onClick={() => {
                    if (q.label.trim() && !confirm(`Remove the question "${q.label}"? Answers people already gave are kept but no longer shown.`)) return;
                    setCustom(custom.filter((_, j) => j !== i));
                  }}
                >
                  ×
                </button>
              </span>
            </div>
            <div className="sb-head">
              <label>
                Question
                <input value={q.label} maxLength={200} placeholder="What church do you attend?" onChange={(e) => setQ(i, { label: e.target.value })} />
              </label>
              <label>
                Answer type
                <select
                  value={q.type}
                  onChange={(e) => {
                    const type = e.target.value as QuestionType;
                    setQ(i, { type, options: CHOICE_TYPES.includes(type) && !q.options.length ? ["", ""] : q.options });
                  }}
                >
                  {QUESTION_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.icon}  {t.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {choice ? (
              <Choices items={q.options} round={q.type !== "checkbox"} onChange={(options) => setQ(i, { options })} />
            ) : (
              <div className={`sb-preview ${q.type}`} aria-hidden="true">{q.type === "short" ? "Short answer text" : "Long answer text"}</div>
            )}
            <label>
              Help text <span className="soft small">(optional)</span>
              <input value={q.help ?? ""} maxLength={200} placeholder="Shown under the question" onChange={(e) => setQ(i, { help: e.target.value })} />
            </label>
            <label className="sb-required">
              <span className="switch">
                <input type="checkbox" role="switch" checked={q.required} onChange={(e) => setQ(i, { required: e.target.checked })} />
                <span aria-hidden="true" />
              </span>
              Required
            </label>
          </section>
        );
      })}

      <button type="button" className="btn sb-add" onClick={addQ}>+ Add a question</button>
    </fieldset>
  );
}
