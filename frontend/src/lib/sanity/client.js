import { createClient } from "next-sanity";

export const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
export const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";
export const apiVersion = "2026-03-20";

// Server only. A viewer (read-only) token: the live preview needs it to read
// drafts and to verify the Studio's request that turns draft mode on.
export const readToken = process.env.SANITY_API_READ_TOKEN || undefined;

// Where the Studio lives: every text of the preview links back to its field.
export const studioUrl =
  process.env.NEXT_PUBLIC_SANITY_STUDIO_URL || "http://localhost:3333";

// Published content through Sanity's API CDN: what every visitor reads.
export const client = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: true,
  perspective: "published",
  token: readToken,
});
