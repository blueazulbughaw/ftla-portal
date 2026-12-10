"use server";

import { safePath } from "@/lib/safe-path";
// Everything the hub saves goes through these server actions.
// Each one checks who is signed in, then writes to Supabase. The database rules in
// supabase/schema.sql stop anyone from changing data that isn't theirs.

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import { HUB_EVENT_COOKIE, MEAL_OPTIONS } from "@/lib/hub";
import { readServe } from "@/lib/serve";
import { readGender } from "@/lib/gender";
import { readCustomAnswers, signupOptions, type SignupAnswers } from "@/lib/signup";

/** "What do you do?" answers: up to 12 short choices. */
const readWork = (f: FormData) => [...new Set(f.getAll("work").map((v) => String(v).trim().slice(0, 80)).filter((v) => v && v !== "__other__" && v !== "__line__"))].slice(0, 12);
import { findEvent } from "@/lib/data";

/**
 * Saves the answers to the questions an organization added to sign-up (built under Sign-up questions).
 * Only questions shown on this form change. Says whether a required one was left blank.
 */
async function saveCustomAnswers(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, formData: FormData) {
  const options = await signupOptions(supabase);
  const asked = options.custom.filter((q) => formData.has(`q_${q.id}__asked`));
  if (!asked.length) return { missing: false };
  const { answers, missing } = readCustomAnswers(formData, asked);
  // Before the database update is run, this fails quietly and the rest of the profile still saves.
  const { data } = await supabase.from("profiles").select("signup_answers").eq("id", userId).maybeSingle();
  const merged: SignupAnswers = { ...((data?.signup_answers as SignupAnswers | null) ?? {}) };
  for (const q of asked) {
    if (answers[q.id]) merged[q.id] = answers[q.id];
    else delete merged[q.id];
  }
  await supabase.from("profiles").update({ signup_answers: merged }).eq("id", userId);
  return { missing };
}

async function signedIn() {
  const user = await getUser();
  if (!user) redirect("/login?next=/hub");
  return { user, supabase: await createClient() };
}

function back(path: string, message: string, kind: "ok" | "error" = "ok"): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(message)}`);
}

/** Sidebar event picker. */
export async function setHubEvent(formData: FormData) {
  const slug = String(formData.get("event") || "");
  if (await findEvent(slug)) {
    (await cookies()).set(HUB_EVENT_COOKIE, slug, { path: "/", maxAge: 60 * 60 * 24 * 180, sameSite: "lax" });
  }
  revalidatePath("/hub", "layout");
}

/** Add or remove a session from My schedule. */
export async function toggleSession(eventSlug: string, sessionId: string, save: boolean) {
  const { user, supabase } = await signedIn();
  if (save) {
    await supabase.from("saved_sessions").upsert({ user_id: user.id, event_slug: eventSlug, session_id: sessionId });
  } else {
    await supabase.from("saved_sessions").delete().match({ user_id: user.id, event_slug: eventSlug, session_id: sessionId });
  }
  revalidatePath("/hub", "layout");
}

export async function saveMealPrefs(formData: FormData) {
  const { user, supabase } = await signedIn();
  const prefs = formData.getAll("meal").map(String).filter((m) => MEAL_OPTIONS.includes(m));
  // Saved for this one event. The profile keeps the latest choice as a starting point for the next event.
  const eventKey = String(formData.get("event_key") || "").slice(0, 80);
  const { error } = eventKey
    ? await supabase.from("event_meal_prefs").upsert({ user_id: user.id, event_key: eventKey, prefs, updated_at: new Date().toISOString() })
    : await supabase.from("profiles").update({ meal_prefs: prefs }).eq("id", user.id);
  if (!error && eventKey) await supabase.from("profiles").update({ meal_prefs: prefs }).eq("id", user.id);
  const to = String(formData.get("back") || "");
  const page = /^\/hub\/[a-z0-9/_-]*$/i.test(to) ? to : "/hub/events";
  if (error) back(page, "Couldn't save. Has the database been set up?", "error");
  revalidatePath("/hub", "layout");
  back(page, "Meal preferences saved.");
}

const clean = (v: FormDataEntryValue | null, max = 200) => String(v ?? "").trim().slice(0, max) || null;
const cleanUrl = (v: FormDataEntryValue | null) => {
  const s = clean(v, 300);
  if (!s) return null;
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
};

/** "React, UX , react" -> ["React", "UX"] */
const tags = (v: FormDataEntryValue | null) => {
  const seen = new Set<string>();
  return String(v ?? "")
    .split(",")
    .map((t) => t.trim().slice(0, 40))
    .filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))
    .slice(0, 15);
};

export async function saveProfile(formData: FormData) {
  const { user, supabase } = await signedIn();
  const update: Record<string, unknown> = {
    display_name: clean(formData.get("display_name"), 80),
    contact_email: clean(formData.get("contact_email"), 120),
    phone: clean(formData.get("phone"), 40),
    linkedin_url: cleanUrl(formData.get("linkedin_url")),
    website_url: cleanUrl(formData.get("website_url")),
    share_name: formData.get("share_name") === "on",
    share_photo: formData.get("share_photo") === "on",
    share_email: formData.get("share_email") === "on",
    share_phone: formData.get("share_phone") === "on",
    share_linkedin: formData.get("share_linkedin") === "on",
    share_website: formData.get("share_website") === "on",
    in_directory: formData.get("in_directory") === "on",
    headline: clean(formData.get("headline"), 120),
    skills: tags(formData.get("skills")),
    interests: tags(formData.get("interests")),
  };
  // Sign-up questions: required once answered, so a blank choice never wipes an answer.
  for (const k of ["region", "heard_from"] as const) {
    const v = clean(formData.get(k), 80);
    if (v) update[k] = v;
  }

  const photo = formData.get("photo");
  if (photo instanceof File && photo.size > 0) {
    if (photo.size > 5 * 1024 * 1024) back("/hub/profile", "That photo is over 5 MB.", "error");
    if (!photo.type.startsWith("image/")) back("/hub/profile", "Choose an image file for your photo.", "error");
    const path = `${user.id}/avatar-${Date.now()}`;
    const { error } = await supabase.storage.from("avatars").upload(path, photo, { contentType: photo.type, upsert: false });
    if (error) back("/hub/profile", `Photo didn't upload: ${error.message}`, "error");
    update.avatar_url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  }

  const gender = readGender(formData.get("gender"));
  // Community involvement tab: what they do and how they would like to help.
  const involvement = { work: readWork(formData), serve: readServe(formData.getAll("serve")), contact_to_volunteer: formData.get("contact_to_volunteer") === "on" };
  // "Prefer not to say" clears an earlier answer.
  let { error } = await supabase.from("profiles").update({ ...update, ...involvement, ...(formData.has("gender") ? { gender } : {}) }).eq("id", user.id);
  // Before the member-reporting and gender database updates are run, save the rest.
  if (error && /work|serve|contact_to_volunteer|gender/.test(error.message)) ({ error } = await supabase.from("profiles").update(update).eq("id", user.id));
  if (error) back("/hub/profile", "Couldn't save. Has the database been set up?", "error");
  const { missing } = await saveCustomAnswers(supabase, user.id, formData);
  revalidatePath("/hub", "layout");
  if (missing) back("/hub/profile", "Saved. One required question under Involvement is still blank.", "error");
  back("/hub/profile", "Profile saved.");
}

/** Save someone from their share card into My contacts. */
export async function saveContact(formData: FormData) {
  const token = String(formData.get("token") || "");
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/c/${token}`)}`);
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_share_card", { token });
  const card = Array.isArray(data) ? data[0] : null;
  if (!card || card.id === user.id) redirect("/hub/contacts");
  await supabase.from("contacts").upsert({ owner_id: user.id, contact_id: card.id });
  revalidatePath("/hub/contacts");
  redirect("/hub/contacts?ok=" + encodeURIComponent("Contact saved."));
}

export async function removeContact(formData: FormData) {
  const { user, supabase } = await signedIn();
  await supabase.from("contacts").delete().match({ owner_id: user.id, contact_id: String(formData.get("id")) });
  revalidatePath("/hub/contacts");
}

export async function dismissAnnouncement(formData: FormData) {
  const { user, supabase } = await signedIn();
  await supabase.from("announcement_dismissals").upsert({ user_id: user.id, announcement_id: String(formData.get("id")) });
  revalidatePath("/hub");
}


/**
 * The first-sign-in questions. Only name and region are required; how they heard about us,
 * gender, work and volunteering are optional here and can be filled in later in My Profile.
 */
export async function saveWelcome(formData: FormData) {
  const { user, supabase } = await signedIn();
  const region = clean(formData.get("region"), 80);
  const name = clean(formData.get("display_name"), 80);
  const next = String(formData.get("next") ?? "");
  const picked = safePath(next);
  const safe = picked.startsWith("/welcome") ? "/hub" : picked;
  const self = `/welcome?next=${encodeURIComponent(safe)}`;
  if (!region || !name) back(self, "Please add your name and region.", "error");
  const update: Record<string, unknown> = { region, display_name: name };
  // Optional answers: only saved when given, so a blank never wipes an earlier answer.
  const heardFrom = clean(formData.get("heard_from"), 80);
  if (heardFrom) update.heard_from = heardFrom;
  const gender = readGender(formData.get("gender"));
  const work = readWork(formData);
  const serve = readServe(formData.getAll("serve"));
  const more = {
    ...(gender ? { gender } : {}),
    ...(work.length ? { work } : {}),
    ...(serve.length ? { serve } : {}),
    ...(formData.get("contact_to_volunteer") === "on" ? { contact_to_volunteer: true } : {}),
  };
  let { error } = await supabase.from("profiles").update({ ...update, ...more }).eq("id", user.id);
  // Before the member-reporting database update is run, save the rest.
  if (error && /serve|contact_to_volunteer|work|gender/.test(error.message)) ({ error } = await supabase.from("profiles").update(update).eq("id", user.id));
  if (error) back(self, "Couldn't save. Has the database update been run?", "error");
  revalidatePath("/", "layout");
  redirect(safe);
}

// ---------- Participants: going, here, and showing up on the list ----------

/** "I'm going" (here = false) or "I'm here" (here = true) for one event, from its Participants tab. */
export async function attendEvent(formData: FormData) {
  const supabase = await createClient();
  if (!(await getUser())) redirect("/login");
  const key = String(formData.get("event_key") ?? "").slice(0, 80);
  const here = formData.get("here") === "1";
  const page = `/hub/events/${key}/participants`;
  const { data, error } = await supabase.rpc("hub_attend", { event_key: key, here });
  if (error) redirect(`${page}?error=${encodeURIComponent("This needs a database update. Ask an organizer to run the latest Supabase update.")}`);
  if (data && data !== "ok") redirect(`${page}?error=${encodeURIComponent(String(data))}`);
  revalidatePath(page);
  redirect(`${page}?ok=${encodeURIComponent(here ? "You're checked in. Say hi to someone new!" : "You're going. See you there!")}`);
}

export async function unattendEvent(formData: FormData) {
  const supabase = await createClient();
  if (!(await getUser())) redirect("/login");
  const key = String(formData.get("event_key") ?? "").slice(0, 80);
  await supabase.rpc("hub_unattend", { event_key: key });
  revalidatePath(`/hub/events/${key}/participants`);
  redirect(`/hub/events/${key}/participants?ok=${encodeURIComponent("Got it. You're no longer going.")}`);
}

/** Lists the signed-in person in the member directory, so others at events can find them. */
export async function listMeInDirectory(formData: FormData) {
  const supabase = await createClient();
  const user = await getUser();
  if (!user) redirect("/login");
  const back = String(formData.get("back") ?? "/hub");
  await supabase.from("profiles").update({ in_directory: true }).eq("id", user.id);
  revalidatePath(back);
  redirect(`${safePath(back)}?ok=${encodeURIComponent("You're on the list. Others can now see your card.")}`);
}
