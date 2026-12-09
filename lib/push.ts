// Server only: imports the private push key. Never import this from a "use client" file.
import webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";

// Web push: sends a notification banner to phones and computers that turned notifications on.
// Needs NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT (a mailto: or https: contact).

export type Sub = { id?: string; endpoint: string; p256dh: string; auth: string; user_agent?: string | null };
export type PushMessage = { title: string; body?: string; url?: string; tag?: string; icon?: string };
export type PushResult = { endpoint: string; device: string; status: "sent" | "expired" | "rejected" | "error"; detail?: string };

export const pushEnabled = () => Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

let ready = false;
function setup() {
  if (ready || !pushEnabled()) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://faithtech.com", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  ready = true;
}

/** A short name for a device, from its browser's user agent. */
export function deviceName(ua?: string | null): string {
  const s = ua ?? "";
  const os = /iphone/i.test(s) ? "iPhone" : /ipad/i.test(s) ? "iPad" : /android/i.test(s) ? "Android" : /mac os/i.test(s) ? "Mac" : /windows/i.test(s) ? "Windows" : /linux/i.test(s) ? "Linux" : "Device";
  const browser = /edg\//i.test(s) ? "Edge" : /chrome|crios/i.test(s) ? "Chrome" : /firefox|fxios/i.test(s) ? "Firefox" : /safari/i.test(s) ? "Safari" : "browser";
  return `${os} · ${browser}`;
}

/** Sends one message to each device. Devices the push service says are gone are removed. Never throws. */
export async function sendPush(supabase: SupabaseClient, subs: Sub[], msg: PushMessage): Promise<PushResult[]> {
  if (!pushEnabled() || subs.length === 0) return [];
  setup();
  const payload = JSON.stringify({ title: msg.title, body: msg.body ?? "", url: msg.url ?? "/hub", tag: msg.tag, icon: msg.icon });
  return Promise.all(
    subs.map(async (s): Promise<PushResult> => {
      const device = deviceName(s.user_agent);
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24 });
        return { endpoint: s.endpoint, device, status: "sent" };
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode ?? 0;
        if (code === 404 || code === 410) {
          await supabase.rpc("forget_push_endpoint", { dead: s.endpoint });
          return { endpoint: s.endpoint, device, status: "expired" };
        }
        if (code === 401 || code === 403) return { endpoint: s.endpoint, device, status: "rejected", detail: "made with an older key; turn notifications off and on again on that device" };
        return { endpoint: s.endpoint, device, status: "error", detail: code ? `status ${code}` : (e as Error).message };
      }
    }),
  );
}
