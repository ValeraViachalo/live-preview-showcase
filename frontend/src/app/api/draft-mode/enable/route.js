import { defineEnableDraftMode } from "next-sanity/draft-mode";
import { client, readToken } from "@/lib/sanity/client";

// Turns draft mode on for the browser that asks — the site then shows drafts
// with click-to-edit texts.
//
// Only the Studio's Presentation tool can do it: the request carries a
// short-lived secret the Studio registered in Sanity, and it is checked
// against Sanity itself with the site's token. Anyone else gets a 401, so the
// same domain safely serves both visitors and editors.
export const { GET } = defineEnableDraftMode({
  client: client.withConfig({ token: readToken, useCdn: false }),
});
