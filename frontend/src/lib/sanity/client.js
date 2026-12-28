import { createClient } from "next-sanity";

export const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
export const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";
export const apiVersion = "2026-03-20";

const readToken = process.env.SANITY_API_READ_TOKEN;

const studioUrl =
  process.env.NEXT_PUBLIC_SANITY_STUDIO_URL || "http://localhost:3333";

// Default client: published content, CDN-cached. Used for all fetches when
// the app is NOT running as a preview deployment.
export const client = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: true,
  perspective: "published",
  token: readToken,
});

// Draft client: uncached, reads draft versions of documents, and stega-encodes
// strings so the Presentation tool can map rendered text back to Studio fields.
// Only used by the draft-mode enable route (and anything else that must always
// see drafts).
export const draftClient = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: false,
  perspective: "drafts",
  token: readToken,
  stega: {
    enabled: true,
    studioUrl,
  },
});
