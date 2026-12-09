"use client";

import { useEffect, useState } from "react";

declare global {
  interface Window {
    appInstall?: { event: (Event & { prompt: () => void; userChoice: Promise<unknown> }) | null; prompt: () => Promise<unknown> };
  }
}

const KEY = "install-later";

/** Caught in <head> before React loads (Chrome fires it once, early). Shared by every Install button. */
export const INSTALL_HEAD_SCRIPT = `
window.appInstall = { event: null, prompt: function () {
  var e = window.appInstall.event;
  if (!e) return Promise.resolve(null);
  window.appInstall.event = null;
  e.prompt();
  return e.userChoice.then(function (c) { document.dispatchEvent(new Event("app-install-done")); return c; });
} };
window.addEventListener("beforeinstallprompt", function (e) {
  e.preventDefault();
  window.appInstall.event = e;
  document.dispatchEvent(new Event("app-installable"));
});
`;

/**
 * Registers the service worker (for notifications) and shows a bottom banner offering to install
 * the app. "Not now" hides it on this device for 14 days. On iPhone it explains Share, Add to Home Screen.
 */
export default function InstallBanner() {
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    let snoozed = false;
    try {
      snoozed = Date.now() < Number(localStorage.getItem(KEY) || 0);
    } catch {}
    if (standalone || snoozed) return;
    const on = () => setShow(true);
    const off = () => setShow(false);
    if (window.appInstall?.event) on();
    document.addEventListener("app-installable", on);
    document.addEventListener("app-install-done", off);
    window.addEventListener("appinstalled", off);
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
      setIos(true);
      on();
    }
    return () => {
      document.removeEventListener("app-installable", on);
      document.removeEventListener("app-install-done", off);
      window.removeEventListener("appinstalled", off);
    };
  }, []);

  if (!show) return null;
  const later = () => {
    try {
      localStorage.setItem(KEY, String(Date.now() + 14 * 864e5));
    } catch {}
    setShow(false);
  };
  return (
    <div className="install-banner" role="dialog" aria-labelledby="install-text">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon-192.png" alt="" width={44} height={44} />
      <p id="install-text">
        {ios ? (
          <>Install <strong>Community Hub</strong>: tap Share, then <strong>Add to Home Screen</strong>.</>
        ) : (
          <>Install <strong>Community Hub</strong> for quick access and event notifications.</>
        )}
      </p>
      <div className="install-banner-actions">
        <button type="button" className="btn small ghost-plain" onClick={later}>Not now</button>
        {!ios && (
          <button type="button" className="btn small" onClick={() => window.appInstall?.prompt().then(() => setShow(false))}>
            Install
          </button>
        )}
      </div>
    </div>
  );
}
