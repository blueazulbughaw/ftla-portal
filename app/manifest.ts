import type { MetadataRoute } from "next";

// Makes the site installable as an app (Add to Home Screen / Install app).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/hub",
    name: "Community Hub",
    short_name: "Hub",
    description: "Your events, agenda, people and announcements in one place.",
    start_url: "/hub",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#16160c",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
