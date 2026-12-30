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
//
// A `Partitioned` cookie (see ../enable) and a plain one of the same name are
// two different cookies, and each is removed only by its own kind of header.
// Next's `draftMode().disable()` removes just the plain one, and its cookie API
// sends one header per name, so both are written by hand.
export async function GET(request) {
  const response = NextResponse.redirect(safeTarget(request));
  const expired =
    "__prerender_bypass=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly";
  if (process.env.NODE_ENV === "production") {
    response.headers.append("Set-Cookie", `${expired}; Secure; SameSite=None`);
    response.headers.append(
      "Set-Cookie",
      `${expired}; Secure; SameSite=None; Partitioned`,
    );
  } else {
    response.headers.append("Set-Cookie", `${expired}; SameSite=Lax`);
  }
  return response;
}
