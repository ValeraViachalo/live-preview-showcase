import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { parseBody } from "next-sanity/webhook";
import { CONTENT_TAG } from "@/lib/sanity/published";

// Called by a Sanity webhook every time a document is published, unpublished
// or deleted (setup: README.md, "Publish webhook").
//
// One publish drops the whole site at once, not just the pages that look
// related: a note is a page of its own and a card on the home page. The
// 60-second timer stays as the fallback for a webhook that never arrives.
export async function POST(request) {
  const secret = process.env.SANITY_REVALIDATE_SECRET;
  if (!secret) {
    // Without a secret anyone could keep the cache permanently cold
    return NextResponse.json(
      { revalidated: false, message: "SANITY_REVALIDATE_SECRET is not set" },
      { status: 500 },
    );
  }

  // `true`: give the Content Lake a few seconds to settle before answering,
  // so the pages rebuilt right after this read the published state
  const { isValidSignature, body } = await parseBody(request, secret, true);
  if (!isValidSignature) {
    return NextResponse.json(
      { revalidated: false, message: "Invalid signature" },
      { status: 401 },
    );
  }

  // Everything read from Sanity, and the content version that makes the next
  // reads bypass the CDN's stale copies (published.js). `expire: 0`: the old
  // data must not be served even once more.
  revalidateTag(CONTENT_TAG, { expire: 0 });
  // The pages themselves: the root layout and everything under it
  revalidatePath("/", "layout");

  return NextResponse.json({
    revalidated: true,
    document: body?._id ?? null,
    type: body?._type ?? null,
  });
}
