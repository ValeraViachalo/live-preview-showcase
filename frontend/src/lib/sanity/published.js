import { cache } from "react";
import { unstable_cache } from "next/cache";
import { client } from "./client";

// The visitors' read path: published content, through Sanity's API CDN,
// cached by Next for 60 seconds — and dropped at once by the publish webhook
// (app/api/revalidate/route.js), which expires this tag.
export const CONTENT_TAG = "sanity-content";

// Why every query carries a version it never uses.
//
// Sanity's CDN may answer the first request after a publish with the content
// from BEFORE it. A page rebuilt by the webhook is exactly that first request,
// so without this it would cache the old content all over again.
//
// The version changes with every publish. Sent along as a GROQ parameter it
// changes the URL of every query, the CDN has no copy of the new URLs, and has
// to ask the Content Lake. Between publishes the version stays put and the CDN
// keeps doing its job.
//
// It lives in Next's cache rather than in a variable, because on a serverless
// host every instance has to see the same one.
const readContentVersion = unstable_cache(
  async () => Date.now().toString(36),
  ["sanity-content-version"],
  { tags: [CONTENT_TAG], revalidate: false },
);

// One read per render, so every query of a page goes out with the same version.
const getContentVersion = cache(() => readContentVersion());

export async function publishedFetch(query, params = {}, tags = []) {
  const contentVersion = await getContentVersion();
  return client.fetch(
    query,
    { ...params, contentVersion },
    { next: { revalidate: 60, tags: [...tags, CONTENT_TAG] } },
  );
}
