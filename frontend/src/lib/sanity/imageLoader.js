"use client";
// `next/image` loader (wired up in next.config.mjs): srcset URLs point straight
// at Sanity's image CDN, which resizes and converts on the fly. The host's own
// optimizer would only re-compress what Sanity already serves, and every image
// would count towards its limits.

const SANITY_IMAGES = "https://cdn.sanity.io/images/";

export default function sanityImageLoader({ src, width, quality }) {
  // Local files and vectors are served as they are
  if (!src.startsWith(SANITY_IMAGES)) return src;
  const url = new URL(src);
  if (url.pathname.endsWith(".svg")) return src;

  // `imageProjection` already puts a `w` on the URL. It is the ceiling: larger
  // srcset steps collapse onto it. Every other param, `rect` (the editor's
  // crop) included, stays as it is.
  const maxWidth = Number(url.searchParams.get("w")) || Infinity;
  url.searchParams.set("w", String(Math.min(width, maxWidth)));
  url.searchParams.set("q", String(quality || 75));
  url.searchParams.set("auto", "format");
  url.searchParams.set("fit", "max"); // never upscale a small original
  return url.href;
}
