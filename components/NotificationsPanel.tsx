"use client";

import { useEffect, useState } from "react";
import { pushStatus, removePushSubscription, savePushSubscription, sendTestPush } from "@/app/hub/push-actions";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function b64urlToBytes(s: string) {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** True when this subscription was made with the current server key (an old key is refused forever). */
function sameKey(sub: PushSubscription) {
  const key = sub.options?.applicationServerKey;
  if (!key) return true;
  const a = new Uint8Array(key);
  const b = b64urlToBytes(KEY);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

type Result = { device: string; status: string; detail?: string };
const STATUS: Record<string, string> = { sent: "Sent", expired: "Expired, removed", rejected: "Refused", error: "Error" };

/** Settings → Notifications: this device's checklist, turn on or off, and a test notification. */
export default function NotificationsPanel() {
  const [supported, setSupported] = useState(true);
  const [permission, setPermission] = useState<NotificationPermission | "unknown">("unknown");
  const [worker, setWorker] = useState(false);
  const [sub, setSub] = useState<PushSubscription | null>(null);
  const [devices, setDevices] = useState<number | null>(null);
  const [serverReady, setServerReady] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const ios = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = typeof window !== "undefined" && (matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);

  const refresh = async () => {
    const s = await pushStatus().catch(() => null);
    if (s) {
      setDevices(s.devices);
      setServerReady(s.enabled);
      if (s.error) setMessage(s.error);
    }
  };

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setSupported(false);
      return;
    }
    setPermission(Notification.permission);
    (async () => {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      setWorker(true);
      let current = await reg.pushManager.getSubscription();
      // Made with an older key: the push service will refuse it, so sign this device up again.
      if (current && KEY && !sameKey(current)) {
        await removePushSubscription(current.endpoint).catch(() => {});
        await current.unsubscribe().catch(() => {});
        current = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlToBytes(KEY) });
        await savePushSubscription(current.toJSON() as never, navigator.userAgent);
      }
      setSub(current);
      await refresh();
    })().catch(() => setWorker(false));
  }, []);

  const turnOn = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const p = await Notification.requestPermission();
      setPermission(p);
      if (p !== "granted") {
        setMessage("Notifications are blocked for this site. Allow them in your browser's site settings, then try again.");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const s = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlToBytes(KEY) }));
      const err = await savePushSubscription(s.toJSON() as never, navigator.userAgent);
      if (err) {
        setMessage(err);
        return;
      }
      setSub(s);
      setMessage("Notifications are on for this device.");
      await refresh();
    } catch (e) {
      setMessage(`Couldn't turn notifications on: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    if (!sub) return;
    setBusy(true);
    await removePushSubscription(sub.endpoint).catch(() => {});
    await sub.unsubscribe().catch(() => {});
    setSub(null);
    setMessage("Notifications are off for this device.");
    await refresh();
    setBusy(false);
  };

  const test = async () => {
    setBusy(true);
    setResults([]);
    const r = await sendTestPush().catch((e) => ({ message: (e as Error).message, results: [] }));
    setMessage(r.message);
    setResults(r.results);
    setBusy(false);
  };

  if (!supported) {
    return (
      <p className="notice">
        {ios && !standalone
          ? "On iPhone and iPad, notifications work once the app is installed: tap Share, then Add to Home Screen, and open it from your home screen."
          : "This browser can't receive notifications. Try Chrome, Edge, Firefox or Safari."}
      </p>
    );
  }

  const check = (ok: boolean | null, yes: string, no: string) => (
    <li className={ok ? "ok" : ok === false ? "no" : ""}>
      <span aria-hidden="true">{ok ? "✓" : ok === false ? "✕" : "…"}</span> {ok ? yes : no}
    </li>
  );

  return (
    <div className="stack">
      {!serverReady && <p className="notice">Notifications aren&apos;t set up on the server yet. An admin needs to add the push keys.</p>}
      <div>
        <h3 className="h3">This device</h3>
        <ul className="device-checks">
          {check(permission === "granted" ? true : permission === "denied" ? false : null, "Notifications allowed", permission === "denied" ? "Notifications are blocked. Allow them in your browser's site settings." : "Not asked yet")}
          {check(worker, "Background helper running", "Background helper not running yet")}
          {check(Boolean(sub), "This device is signed up", "This device isn't signed up")}
        </ul>
      </div>
      <div className="row">
        {sub ? (
          <button type="button" className="btn ghost" onClick={turnOff} disabled={busy}>Turn off on this device</button>
        ) : (
          <button type="button" className="btn" onClick={turnOn} disabled={busy || !serverReady}>Turn on notifications</button>
        )}
        <button type="button" className="btn ghost" onClick={test} disabled={busy || !serverReady}>Send test notification</button>
        {devices !== null && <span className="soft small">{devices} {devices === 1 ? "device" : "devices"} signed up</span>}
      </div>
      {message && <p className="notice small" role="status">{message}</p>}
      {results.length > 0 && (
        <ul className="device-checks">
          {results.map((r, i) => (
            <li key={i} className={r.status === "sent" ? "ok" : "no"}>
              <span aria-hidden="true">{r.status === "sent" ? "✓" : "✕"}</span> {r.device}: {STATUS[r.status] ?? r.status}{r.detail ? ` (${r.detail})` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
