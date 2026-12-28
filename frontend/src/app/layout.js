import localFont from "next/font/local";
import { draftMode } from "next/headers";
import { VisualEditing } from "next-sanity/visual-editing";

import "@/styles/reset.scss";
import "@/styles/global.scss";

import { SanityLive } from "@/lib/sanity/live";
import { isPreviewMode } from "@/lib/sanity/previewMode";
import DraftModeGuard from "@/components/DraftModeGuard/DraftModeGuard";

const gtAlpina = localFont({
  src: [
    {
      path: "./fonts/GT-Alpina-Standard-Regular.woff2",
      weight: "400",
      style: "normal",
    },
  ],
  variable: "--font-gt-alpina",
});

const gtAlpinaCondensed = localFont({
  src: [
    {
      path: "./fonts/GT-Alpina-Condensed-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/GT-Alpina-Condensed-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-gt-alpina-condensed",
});

export const metadata = {
  title: "NESSE — Live Preview Demo",
  description:
    "Minimal demo of Sanity live preview (Presentation tool + Next.js draft mode).",
};

export default async function RootLayout({ children }) {
  // Draft mode only matters on the preview deployment; on production we never
  // even call draftMode() so the page stays fully static/cacheable.
  const previewEnabled = isPreviewMode();
  const { isEnabled: isDraft } = previewEnabled
    ? await draftMode()
    : { isEnabled: false };

  return (
    <html lang="en" className="html">
      <body
        className={`${gtAlpina.variable} ${gtAlpinaCondensed.variable} body`}
      >
        {children}
        {previewEnabled && (
          <>
            {/* Listens to the Live Content API and revalidates the fetches
                whose sync tags match the changed documents. */}
            <SanityLive />
            {/* Click-to-edit overlays + postMessage bridge to the Studio's
                Presentation tool. */}
            <VisualEditing />
            {/* Auto-exit draft mode when the page is opened outside the
                Presentation tool (stale cookie in a normal tab). */}
            {isDraft && <DraftModeGuard />}
            {isDraft && (
              <a
                href="/api/draft-mode/disable"
                style={{
                  position: "fixed",
                  bottom: 8,
                  right: 8,
                  zIndex: 99999,
                  padding: "4px 8px",
                  background: "#22c55e",
                  color: "#fff",
                  fontSize: 12,
                  fontFamily: "monospace",
                  borderRadius: 4,
                }}
              >
                draft mode — exit
              </a>
            )}
          </>
        )}
      </body>
    </html>
  );
}
