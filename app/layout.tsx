import type { Metadata } from "next";
import { cookies } from "next/headers";
import Header from "@/components/Header";
import { MODE_COOKIE, modeCss, userMode } from "@/lib/themes";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Community Hub", template: "%s · Community Hub" },
  description: "Homepages, event pages, attendee hubs and planning tools for communities.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // A signed-in person's own light or dark choice applies on every page, not only community pages.
  const mode = modeCss(userMode((await cookies()).get(MODE_COOKIE)?.value));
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
      </head>
      <body>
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
