import { defineLive } from "next-sanity/live";
import { client } from "./client";
import { isPreviewMode } from "./previewMode";

const token = process.env.SANITY_API_READ_TOKEN;
const studioUrl =
  process.env.NEXT_PUBLIC_SANITY_STUDIO_URL || "http://localhost:3333";

// Stega studioUrl must be set on the client passed to defineLive so that
// liveFetch can enable stega overlays when draftMode is on.
const liveClient = client.withConfig({
  stega: { studioUrl },
});

export const { sanityFetch: liveFetch, SanityLive } = defineLive({
  client: liveClient,
  serverToken: token,
  browserToken: token,
});

// Single entry point for page-level fetches.
//
// Preview deployment (NEXT_PUBLIC_MODE=preview-mode):
//   liveFetch from defineLive — attaches Sanity sync tags so <SanityLive />
//   can invalidate the right cache entries on live content events, and it
//   switches to the drafts perspective + stega encoding automatically when
//   Next.js draft mode is enabled.
//
// Production deployment (any other mode):
//   plain published, CDN-backed read with time+tag revalidation. No preview
//   machinery in the response at all.
export async function sanityFetch({ query, params = {}, tags = [] }) {
  if (isPreviewMode()) {
    const { data } = await liveFetch({ query, params, tags });
    return data;
  }
  return client.fetch(query, params, { next: { revalidate: 60, tags } });
}
