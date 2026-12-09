import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import Header from "@/components/Header";
import SafetyNet from "@/components/SafetyNet";
import { MODE_COOKIE, TEXT_COOKIE, modeCss, textSizeCss, userMode, userTextSize } from "@/lib/themes";
import { INSTALL_HEAD_SCRIPT } from "@/components/InstallBanner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Community Hub", template: "%s · Community Hub" },
  description: "Homepages, event pages, attendee hubs and planning tools for communities.",
  appleWebApp: { capable: true, title: "Hub", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#16160c", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // A signed-in person's own light or dark choice applies on every page, not only community pages.
  const jar = await cookies();
  const mode = modeCss(userMode(jar.get(MODE_COOKIE)?.value));
  // Text size from My Settings, on this device.
  const textSize = textSizeCss(userTextSize(jar.get(TEXT_COOKIE)?.value));
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
        />
        {mode && <style>{mode}</style>}
        {textSize && <style id="text-size">{textSize}</style>}
        {/* Catches the browser's install offer before the page finishes loading. */}
        <script dangerouslySetInnerHTML={{ __html: INSTALL_HEAD_SCRIPT }} />
      </head>
      <body>
        {/* Confirms deletes, shows a spinner while saving, warns before leaving unsaved changes. */}
        <Suspense fallback={null}>
          <SafetyNet />
        </Suspense>
        <Header />
        {children}
        <footer className="footer">
          <div className="wrap footer-in">
            <p>
              <b>Community Hub</b> · Homepages, events and attendee hubs for communities.
            </p>
            <p>
              <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
