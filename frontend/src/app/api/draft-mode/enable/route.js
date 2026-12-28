import { defineEnableDraftMode } from "next-sanity/draft-mode";
import { NextResponse } from "next/server";
import { draftClient } from "@/lib/sanity/client";
import { isPreviewMode } from "@/lib/sanity/previewMode";

// The Presentation tool opens this URL (signed with a secret it exchanges
// with the Sanity API) before loading the site in its iframe. next-sanity
// verifies the signature with the token on the client, then enables Next.js
// draft mode by setting the draft-mode cookie.
const { GET: enableDraftMode } = defineEnableDraftMode({
  client: draftClient,
});

export async function GET(request) {
  // On a non-preview deployment this endpoint does not exist.
  if (!isPreviewMode()) {
    return new NextResponse("Not found", { status: 404 });
  }
  return enableDraftMode(request);
}
