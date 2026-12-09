"use server";

// Turning notifications on and off for one device, and the test notification.
// Called from the Notifications page in My Settings.

import { createClient, getUser } from "@/lib/supabase/server";
import { pushEnabled, sendPush, type PushResult, type Sub } from "@/lib/push";

const NEEDS_SQL = "Notifications need a database update. Run supabase/updates/2026-12-push-notifications.sql in Supabase.";

async function me() {
  const user = await getUser();
  if (!user) throw new Error("Sign in first.");
  return { user, supabase: await createClient() };
}

/** Saves this device's push subscription for the signed-in person. */
export async function savePushSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, userAgent: string): Promise<string | null> {
  const { user, supabase } = await me();
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) return "That device sent an incomplete subscription.";
  const row = { user_id: user.id, endpoint: sub.endpoint.slice(0, 1000), p256dh: sub.keys.p256dh.slice(0, 200), auth: sub.keys.auth.slice(0, 100), user_agent: userAgent.slice(0, 300) };
  // The same device signing in as someone else takes the device over.
  await supabase.rpc("forget_push_endpoint", { dead: row.endpoint });
  const { error } = await supabase.from("push_subscriptions").insert(row);
  if (error) return /push_subscriptions/.test(error.message) ? NEEDS_SQL : `Couldn't save: ${error.message}`;
  return null;
}

/** Forgets this device. */
export async function removePushSubscription(endpoint: string): Promise<void> {
  const { supabase } = await me();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
}

/** How many of my devices have notifications on, and whether the server can send. */
export async function pushStatus(): Promise<{ enabled: boolean; devices: number; error?: string }> {
  const { user, supabase } = await me();
  const { count, error } = await supabase.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  return { enabled: pushEnabled(), devices: count ?? 0, error: error ? NEEDS_SQL : undefined };
}

/** Sends "Notifications are working" to every device of mine, with a result for each one. */
export async function sendTestPush(): Promise<{ message: string; results: PushResult[] }> {
  const { user, supabase } = await me();
  if (!pushEnabled()) return { message: "Notifications aren't set up on the server yet.", results: [] };
  const { data, error } = await supabase.from("push_subscriptions").select("endpoint,p256dh,auth,user_agent").eq("user_id", user.id);
  if (error) return { message: NEEDS_SQL, results: [] };
  const subs = (data ?? []) as Sub[];
  if (!subs.length) return { message: "No device has notifications on. Turn them on first.", results: [] };
  const results = await sendPush(supabase, subs, { title: "It works ✨", body: "Notifications are working on this device.", url: "/hub/settings/notifications", tag: "test" });
  const sent = results.filter((r) => r.status === "sent").length;
  return {
    message: sent ? `Test sent to ${sent} ${sent === 1 ? "device" : "devices"}. It should pop up in a few seconds.` : "The test couldn't be delivered. See each device below.",
    results,
  };
}
