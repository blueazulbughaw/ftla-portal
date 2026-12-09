"use server";

// The prayer bank's saves. The database functions in supabase/updates/2026-12-prayer-bank.sql
// decide who may do what, so these only pass the request along and send notifications.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import { pushEnabled, sendPush, type Sub } from "@/lib/push";
import { cleanOrgSlug } from "@/lib/slugs";

const MINE = "/hub/prayer";
const BANK = "/hub/prayer/bank";

async function signedIn() {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(BANK)}`);
  return { user, supabase: await createClient() };
}

function back(path: string, message: string, kind: "ok" | "error" = "ok"): never {
  redirect(`${path}?${kind}=${encodeURIComponent(message)}`);
}

async function myName(supabase: Awaited<ReturnType<typeof createClient>>, userId: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle();
  return ((data?.display_name as string | null) ?? "").trim() || "Someone";
}

export async function addPrayerRequest(formData: FormData) {
  const { supabase } = await signedIn();
  const body = String(formData.get("body") ?? "").trim();
  const org = cleanOrgSlug(formData.get("org"));
  if (!body) back(MINE, "Write your prayer request first.", "error");
  if (!org) back(MINE, "Pick the community to share it with.", "error");
  const { error } = await supabase.rpc("add_prayer_request", { org_slug: org, request_body: body.slice(0, 2000), show_my_name: formData.get("show_name") !== "no" });
  if (error) back(MINE, error.message, "error");
  revalidatePath("/hub/prayer", "layout");
  back(MINE, "Your prayer request is shared. Your community can now pray for you.");
}

export async function deletePrayerRequest(formData: FormData) {
  const { supabase } = await signedIn();
  const from = formData.get("from") === "bank" ? BANK : MINE;
  const { error } = await supabase.rpc("delete_prayer_request", { request: String(formData.get("id") ?? "") });
  if (error) back(from, error.message, "error");
  revalidatePath("/hub/prayer", "layout");
  back(from, "Prayer request removed.");
}

export async function setPrayerAnswered(formData: FormData) {
  const { supabase } = await signedIn();
  const answered = formData.get("answered") === "yes";
  const { error } = await supabase.rpc("set_prayer_answered", { request: String(formData.get("id") ?? ""), answered });
  if (error) back(MINE, error.message, "error");
  revalidatePath("/hub/prayer", "layout");
  back(MINE, answered ? "Praise God! Your community will see this prayer was answered." : "Marked as still praying.");
}

/**
 * "Prayed for you", from the button on the prayer bank. With `message`, saves or changes the
 * words of the prayer too. The requester gets a notification the first time, and again when words are added.
 */
export async function prayFor(requestId: string, message: string | null): Promise<{ error?: string }> {
  const { user, supabase } = await signedIn();
  const { error } = await supabase.rpc("pray_for", { request: requestId, prayer_message: message ?? "" });
  if (error) return { error: error.message };
  if (pushEnabled()) {
    const { data } = await supabase.rpc("prayer_push_targets", { request: requestId });
    const subs = (data ?? []) as Sub[];
    if (subs.length) {
      const name = await myName(supabase, user.id);
      await sendPush(supabase, subs, {
        title: message?.trim() ? `🙏 ${name} wrote a prayer for you` : `🙏 ${name} prayed for you`,
        body: message?.trim() ? "Open the prayer bank to read it." : "Someone in your community is praying for you.",
        url: MINE,
        tag: `prayed-${requestId}-${user.id}`,
      });
    }
  }
  revalidatePath("/hub/prayer", "layout");
  return {};
}

/** Takes back "Prayed for you", and the prayer's words with it. */
export async function unpray(requestId: string): Promise<{ error?: string }> {
  const { supabase } = await signedIn();
  const { error } = await supabase.rpc("unpray", { request: requestId });
  revalidatePath("/hub/prayer", "layout");
  return error ? { error: error.message } : {};
}

/** The requester thanks someone who prayed, with or without their own name. */
export async function thankPrayer(formData: FormData) {
  const { user, supabase } = await signedIn();
  const prayer = String(formData.get("prayer_id") ?? "");
  const thanks = String(formData.get("thanks") ?? "").trim();
  const named = formData.get("named") === "on";
  if (!thanks) back(MINE, "Write a short thank-you first.", "error");
  const { error } = await supabase.rpc("thank_prayer", { prayer, thanks_message: thanks.slice(0, 1000), show_my_name: named });
  if (error) back(MINE, error.message, "error");
  if (pushEnabled()) {
    const { data } = await supabase.rpc("thanks_push_targets", { prayer });
    const subs = (data ?? []) as Sub[];
    if (subs.length) {
      const from = named ? await myName(supabase, user.id) : "Someone you prayed for";
      await sendPush(supabase, subs, { title: `💛 ${from} said thank you`, body: thanks.slice(0, 160), url: BANK, tag: `thanks-${prayer}` });
    }
  }
  revalidatePath("/hub/prayer", "layout");
  back(MINE, "Thank-you sent.");
}
