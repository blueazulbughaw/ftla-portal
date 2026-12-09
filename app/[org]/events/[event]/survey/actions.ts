"use server";

import { redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import { findEventBySlugs } from "@/lib/data";

/** Saves someone's after-event survey. Answering again updates their earlier answers. */
export async function submitSurvey(formData: FormData) {
  const org = String(formData.get("org") ?? "");
  const slug = String(formData.get("event") ?? "");
  const page = `/${org}/events/${slug}/survey`;
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(page)}`);
  const full = await findEventBySlugs(org, slug);
  if (!full?.fromDb || !full.surveyQuestions?.length) redirect(`/${org}/events/${slug}`);

  // Only answers to this event's questions, within their choices, are kept.
  const answers: Record<string, string | string[]> = {};
  for (const q of full.surveyQuestions) {
    if (q.type === "multi") {
      const picked = formData.getAll(q.id).map(String).filter((v) => q.options?.includes(v));
      if (picked.length) answers[q.id] = picked;
    } else {
      const v = String(formData.get(q.id) ?? "").trim().slice(0, 2000);
      if (!v) continue;
      if (q.type === "rating" && !/^[1-5]$/.test(v)) continue;
      if (q.type === "choice" && !q.options?.includes(v)) continue;
      answers[q.id] = v;
    }
    if (q.required && !answers[q.id]) redirect(`${page}?error=${encodeURIComponent(`Please answer: ${q.label}`)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("event_survey_responses")
    .upsert({ event_id: full.key, user_id: user.id, answers, updated_at: new Date().toISOString() }, { onConflict: "event_id,user_id" });
  if (error) redirect(`${page}?error=${encodeURIComponent("Couldn't save your answers. Please try again.")}`);
  redirect(`${page}?ok=1`);
}
