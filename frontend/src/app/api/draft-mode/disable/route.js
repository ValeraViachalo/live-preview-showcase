import { draftMode } from "next/headers";
import { NextResponse } from "next/server";

// `redirect` resolved against this site; anything that ends up on another
// origin falls back to the home page, so the route cannot be used to send
// someone to a foreign domain. The origins are compared after parsing: a check
// of the string itself misses spellings like "/\evil.com", which browsers and
// `new URL` read as "//evil.com".
function safeTarget(request) {
  const home = new URL("/", request.url);
  const redirect = new URL(request.url).searchParams.get("redirect") || "/";
  if (!URL.canParse(redirect, home)) return home;
  const target = new URL(redirect, home);
  return target.origin === home.origin ? target : home;
}

// Leaves draft mode and goes back to the published page.
export async function GET(request) {
  (await draftMode()).disable();
  return NextResponse.redirect(safeTarget(request));
}
