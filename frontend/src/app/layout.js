import localFont from "next/font/local";
import { draftMode } from "next/headers";

import "@/styles/reset.scss";
import "@/styles/global.scss";

import DraftMode from "@/components/DraftMode/DraftMode";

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
  // On only inside the Studio's Presentation tool (it sets the cookie through
  // /api/draft-mode/enable). Reading it keeps prerendered pages prerendered:
  // for a visitor it is simply off.
  const { isEnabled: isDraft } = await draftMode();

  return (
    <html lang="en" className="html">
      <body
        className={`${gtAlpina.variable} ${gtAlpinaCondensed.variable} body`}
      >
        {children}
        {isDraft && <DraftMode />}
      </body>
    </html>
  );
}
