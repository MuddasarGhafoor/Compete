import type { Metadata } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { NewPageAtTop } from "@/components/new-page-at-top";
import { ThemeWatcher } from "@/components/theme-watcher";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { siteUrl } from "@/lib/site";
import { themeScript } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Serif for large headlines (`font-display`).
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const description =
  "Track your daily routines, connect with friends, and compete to see who performs best.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Compete",
    template: "%s · Compete",
  },
  description,
  // The picture is app/opengraph-image.png
  openGraph: { siteName: "Compete", title: "Compete", description, type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // The theme script below adds `.dark` before React loads, so the class differs from the server HTML.
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased`}
    >
      <head>
        {/* Applies the saved light/dark theme before the first paint (no flash). */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full font-sans">
        <ThemeWatcher />
        <Suspense fallback={null}>
          <NewPageAtTop />
        </Suspense>
        {/* `isolate` keeps popups (menus, selects, tooltips) stacking above the page. */}
        <div className="isolate flex min-h-dvh flex-col">
          <TooltipProvider>{children}</TooltipProvider>
        </div>
        {/* On phones, toasts sit above the app's bottom tab bar. */}
        <Toaster position="bottom-right" mobileOffset={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }} />
      </body>
    </html>
  );
}
