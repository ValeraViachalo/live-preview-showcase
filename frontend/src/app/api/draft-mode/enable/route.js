import { cookies, draftMode } from "next/headers";
import { defineEnableDraftMode } from "next-sanity/draft-mode";
import { client, readToken } from "@/lib/sanity/client";

// Turns draft mode on for the browser that asks — the site then shows drafts
// with click-to-edit texts.
//
// Only the Studio's Presentation tool can do it: the request carries a
// short-lived secret the Studio registered in Sanity, and it is checked
// against Sanity itself with the site's token. Anyone else gets a 401, so the
// same domain safely serves both visitors and editors.
const { GET: enableDraftMode } = defineEnableDraftMode({
  client: client.withConfig({ token: readToken, useCdn: false }),
});

// The deployed Studio shows the site in a frame on another domain, which makes
// the draft-mode cookie a third-party one. Safari drops those unless they are
// `Partitioned` (kept for this site inside this Studio only; Safari 26.2+), and
// next-sanity does not set that, so the cookie is written again with it.
// Without the cookie the frame shows the published page and the Studio reports
// "Unable to connect to visual editing".
export async function GET(request) {
  try {
    return await enableDraftMode(request);
  } finally {
    // `finally`, because success ends in a thrown redirect
    if (process.env.NODE_ENV === "production" && (await draftMode()).isEnabled) {
      const jar = await cookies();
      jar.set({
        name: "__prerender_bypass",
        value: jar.get("__prerender_bypass")?.value,
        httpOnly: true,
        path: "/",
        secure: true,
        sameSite: "none",
        partitioned: true,
      });
    }
  }
}
