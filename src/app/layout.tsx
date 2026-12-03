import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { AppProviders } from "@/components/providers/app-providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "i link u – AI Resource Hub", template: "%s · AI Resource Hub" },
  description: "ספריית משאבים אישית ל-AI, שיווק דיגיטלי, עיצוב אתרים, פיתוח ואוטומציות.",
  applicationName: "AI Resource Hub",
  appleWebApp: { capable: true, title: "AI Hub", statusBarStyle: "default" },
  robots: { index: false, follow: false },
  icons: { icon: "/icon.svg", apple: "/apple-icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafaf9" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0c0e" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl" suppressHydrationWarning>
      <body>
        {/* Dynamic routes (/resources/[id] …) read the URL on the client; the Suspense
            boundary lets Next prerender a shell for them. Static routes never suspend here. */}
        <Suspense fallback={<div className="min-h-dvh bg-bg" aria-busy="true" />}>
          <AppProviders>{children}</AppProviders>
        </Suspense>
      </body>
    </html>
  );
}
