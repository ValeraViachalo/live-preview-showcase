import { draftMode } from "next/headers";
import { NextResponse } from "next/server";

// Clears the draft-mode cookie and sends the visitor back to the page they
// were on (used by the Presentation tool and the manual "exit draft" link).
export async function GET(request) {
  (await draftMode()).disable();
  const url = new URL(request.url);
  const redirectTo = url.searchParams.get("redirect") || "/";
  return NextResponse.redirect(new URL(redirectTo, request.url));
}
