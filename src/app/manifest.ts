import type { MetadataRoute } from "next";

/**
 * PWA manifest. `share_target` puts "SRC.HUB" in the Android share sheet once the
 * app is installed (Chrome → Add to Home screen). iOS Safari doesn't support
 * share targets — use the iOS Shortcut described in docs/CAPTURE.md instead.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SRC.HUB",
    short_name: "SRC.HUB",
    description: "ספריית משאבים אישית ל-AI, עיצוב, פיתוח ושיווק",
    start_url: "/",
    display: "standalone",
    dir: "rtl",
    lang: "he",
    background_color: "#0c0c0e",
    theme_color: "#5ec06a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    share_target: {
      action: "/share",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
  } as MetadataRoute.Manifest;
}
