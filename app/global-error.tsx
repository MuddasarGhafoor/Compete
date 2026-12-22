"use client";

import { ErrorContent } from "@/components/error-content";
import { themeScript } from "@/lib/theme";
import "./globals.css";

/** Last resort, when the root layout itself fails: brings its own <html>, styles and theme. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full antialiased">
      <head>
        <title>Something went wrong · Compete</title>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full font-sans">
        <main className="flex min-h-dvh px-4">
          <ErrorContent error={error} retry={retry} href="/" label="Back to home" />
        </main>
      </body>
    </html>
  );
}
