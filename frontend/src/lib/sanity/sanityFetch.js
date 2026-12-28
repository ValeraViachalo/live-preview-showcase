import { draftMode } from "next/headers";
import { liveFetch } from "./live";
import { publishedFetch } from "./published";

// Single entry point for page-level fetches. Pages pass `query / params /
// tags` and never touch clients, caching or perspectives.
//
// - draft mode off (every visitor): published content, CDN-backed, cached.
//   Checking draft mode does not make a page dynamic: prerendered pages stay
//   prerendered and simply see it as off.
// - draft mode on (only the Studio's Presentation tool can turn it on):
//   drafts, uncached, live, texts clickable.
//
// `$preview` is always defined, so a query can ask for preview-only data
// (see editProjection.js) without caring where it runs.
//
// `stega: false` switches the click-to-edit pointers off for one query, for
// data that is read by code rather than shown.
export async function sanityFetch({ query, params = {}, tags = [], stega }) {
  const { isEnabled: isDraft } = await draftMode();

  if (!isDraft) {
    return publishedFetch(query, { ...params, preview: false }, tags);
  }

  const { data } = await liveFetch({
    query,
    params: { ...params, preview: true },
    tags,
    ...(stega === false ? { stega: false } : {}),
  });
  return data;
}
