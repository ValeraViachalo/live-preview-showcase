import { defineLive } from "next-sanity/live";
import { client, readToken, studioUrl } from "./client";
import { stegaFilter } from "./stegaFilter";

// The live preview read path: drafts, uncached, every text carrying an
// invisible pointer to its field in the Studio (stega). Used only while Next's
// draft mode is on (see sanityFetch.js).
//
// `stega.studioUrl` on the client is what lets `liveFetch` turn stega on.
const liveClient = client.withConfig({
  stega: { studioUrl, filter: stegaFilter },
});

export const { sanityFetch: liveFetch, SanityLive } = defineLive({
  client: liveClient,
  // Lets the server read drafts
  serverToken: readToken,
  // Handed to the browser only while draft mode is on, for the connection
  // that streams draft edits
  browserToken: readToken,
});
