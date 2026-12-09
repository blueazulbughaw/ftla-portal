// Sign-up question types and helpers that are safe in the browser too (the builder uses them).
// lib/signup.ts adds the server part that loads the saved questions.

/** The kinds of answer a question can take, like in Google Forms. */
export const QUESTION_TYPES = [
  { value: "short", label: "Short answer", icon: "—" },
  { value: "long", label: "Paragraph", icon: "≡" },
  { value: "dropdown", label: "Dropdown", icon: "▾" },
  { value: "radio", label: "Multiple choice (pick one)", icon: "◉" },
  { value: "checkbox", label: "Checkboxes (pick any)", icon: "☑" },
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number]["value"];
export const CHOICE_TYPES: QuestionType[] = ["dropdown", "radio", "checkbox"];

/** A question an organization added to sign-up. Answers are saved on the profile under its id. */
export type CustomQuestion = { id: string; label: string; type: QuestionType; options: string[]; required: boolean; help?: string };
/** The three built-in questions: their wording can change, and they show as a dropdown or as round buttons. */
export type BuiltinKey = "region" | "heard_from" | "work";
export type BuiltinStyle = { label: string; style: "dropdown" | "radio" };

export type SignupOptions = {
  regions: string[];
  sources: string[];
  work: string[];
  builtin: Record<BuiltinKey, BuiltinStyle>;
  custom: CustomQuestion[];
};

export const DEFAULT_BUILTIN: Record<BuiltinKey, BuiltinStyle> = {
  region: { label: "Where in the LA area are you?", style: "dropdown" },
  heard_from: { label: "How did you hear about FaithTech?", style: "dropdown" },
  work: { label: "What do you do?", style: "dropdown" },
};

const isType = (t: unknown): t is QuestionType => QUESTION_TYPES.some((q) => q.value === t);

/** Cleans questions coming from the builder or the database: right types, short text, no empty choices. */
export function cleanCustom(list: unknown): CustomQuestion[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((q) => q as Partial<CustomQuestion>)
    .filter((q) => typeof q?.label === "string" && q.label.trim() && isType(q.type))
    .slice(0, 30)
    .map((q, i) => {
      const type = q.type as QuestionType;
      return {
        id: String(q.id || `q${Date.now().toString(36)}${i}`).replace(/[^a-z0-9_]/gi, "").slice(0, 24) || `q${i}`,
        label: q.label!.trim().slice(0, 200),
        type,
        options: CHOICE_TYPES.includes(type) ? parseChoices((q.options ?? []).join("\n")) : [],
        required: Boolean(q.required),
        help: q.help ? String(q.help).trim().slice(0, 200) || undefined : undefined,
      };
    })
    .filter((q) => !CHOICE_TYPES.includes(q.type) || q.options.length > 0);
}

export function cleanBuiltin(raw: unknown): Record<BuiltinKey, BuiltinStyle> {
  const r = (raw ?? {}) as Partial<Record<BuiltinKey, Partial<BuiltinStyle>>>;
  const one = (k: BuiltinKey): BuiltinStyle => ({
    label: (typeof r[k]?.label === "string" && r[k]!.label!.trim().slice(0, 200)) || DEFAULT_BUILTIN[k].label,
    style: r[k]?.style === "radio" ? "radio" : "dropdown",
  });
  return { region: one("region"), heard_from: one("heard_from"), work: one("work") };
}

export type SignupAnswers = Record<string, string | string[]>;

/** Reads the answers to the added questions from a submitted form (fields named q_<id>). */
export function readCustomAnswers(formData: FormData, questions: CustomQuestion[]): { answers: SignupAnswers; missing: boolean } {
  const answers: SignupAnswers = {};
  let missing = false;
  for (const q of questions) {
    if (q.type === "checkbox") {
      const v = formData.getAll(`q_${q.id}`).map(String).filter((x) => q.options.includes(x));
      if (v.length) answers[q.id] = v;
    } else {
      const v = String(formData.get(`q_${q.id}`) ?? "").trim().slice(0, q.type === "long" ? 2000 : 300);
      if (v && (!CHOICE_TYPES.includes(q.type) || q.options.includes(v))) answers[q.id] = v;
    }
    if (q.required && formData.has(`q_${q.id}__asked`) && !answers[q.id]) missing = true;
  }
  return { answers, missing };
}

/** One choice per line, trimmed, no blanks or repeats. */
export const parseChoices = (text: string) =>
  [...new Set(text.split(/\r?\n/).map((l) => l.trim().slice(0, 80)).filter(Boolean))].slice(0, 60);
