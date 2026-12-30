# How Sanity Live Preview Works (Next.js App Router)

A self-contained explanation of the live-preview setup used in this demo: a
Sanity Studio with the **Presentation tool** on one side, and a **Next.js App
Router** site using **`next-sanity`** on the other. Editors open the website
*inside* the Studio, click any text or image to jump to the field that produced
it, and watch the page update in real time as they type — while visitors of the
same site keep getting only published content.

No prior context needed. Every snippet below is generic and copy-pastable.

---

## 1. The big picture

```
┌─────────────────────────── Sanity Studio (localhost:3333) ──────────────────────────┐
│                                                                                     │
│  Presentation tool                                                                  │
│  ┌───────────────────────────────┐    ┌───────────────────────────────────────┐    │
│  │ Document form (fields)        │    │ <iframe src="http://localhost:3000">  │    │
│  │                               │◄──►│   the actual website, in draft mode   │    │
│  │ typing here updates iframe    │    │   click-to-edit overlays enabled      │    │
│  └───────────────────────────────┘    └───────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────────────┘
                                             │
                                             │ 1. GET /api/draft-mode/enable?sanity-preview-secret=…
                                             │ 2. sets Next.js draft-mode cookie
                                             ▼
┌──────────────────────────── Next.js site (localhost:3000) ──────────────────────────┐
│  draft mode OFF → published content, CDN, cached          (what visitors see)       │
│  draft mode ON  → draft content, no cache, stega-encoded  (what the iframe sees)    │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

Four cooperating mechanisms:

1. **Draft mode** (Next.js) — a signed cookie that flips the site from
   "published, cached" to "drafts, uncached".
2. **Stega** (Sanity) — invisible characters embedded in every string the API
   returns while previewing, encoding *which document and field* produced that
   string. This is what makes text on the page click-to-editable.
3. **Live Content API** (`defineLive` from `next-sanity`) — a server-sent-events
   subscription; when content changes, exactly the right fetches revalidate.
4. **Presentation tool** (Studio plugin) — the iframe host that wires it all
   together and syncs field edits into the page in real time.

---

## 2. One deployment for visitors and editors

There is no separate preview deployment and no build flag. The only switch is
Next.js **draft mode**, a cookie that only the Studio can obtain (§4):

| Who | Cookie | What they get |
|---|---|---|
| **Visitor** | no | Prerendered static pages: published content, CDN, cached. No overlays, no connection to Sanity, no token. |
| **Editor in the Studio** | yes | The same routes rendered on demand: drafts, uncached, clickable. |

Calling `draftMode()` does not make a page dynamic: `next build` still lists the
pages as static, and a visitor simply gets `isEnabled: false`.

```bash
# .env
NEXT_PUBLIC_SANITY_PROJECT_ID=xxxxxxxx
NEXT_PUBLIC_SANITY_DATASET=production
NEXT_PUBLIC_SANITY_STUDIO_URL=http://localhost:3333   # deployed Studio on the deployed site
SANITY_API_READ_TOKEN=sk...          # read-only "viewer" token, server only
SANITY_REVALIDATE_SECRET=...         # shared with the publish webhook (§6)
```

---

## 3. The client

```js
// client.js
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
```

The token only ever needs **viewer** (read-only) rights:

```bash
npx sanity tokens add "read" --role viewer
```

---

## 4. Draft mode routes: how the Studio flips the switch

When the Presentation tool loads the site into its iframe it first calls an
*enable* endpoint on the site with a short-lived secret (`?sanity-preview-secret=…`)
that it registered with the Sanity API. `next-sanity` verifies the secret
**against the Sanity API itself** using the client's token — so nobody can
enable draft mode on your site without Studio access.

```js
// app/api/draft-mode/enable/route.js
import { cookies, draftMode } from "next/headers";
import { defineEnableDraftMode } from "next-sanity/draft-mode";
import { client, readToken } from "@/lib/sanity/client";

// Turns draft mode on for the browser that asks — the site then shows drafts
// with click-to-edit texts.
//
// Only the Studio's Presentation tool can do it: the request carries a
// short-lived secret the Studio registered in Sanity, and it is checked
// against Sanity itself with the site's token. Anyone else gets a 401, so the
// same domain safely serves both visitors and editors.
const { GET: enableDraftMode } = defineEnableDraftMode({
  client: client.withConfig({ token: readToken, useCdn: false }),
});

// The deployed Studio shows the site in a frame on another domain, which makes
// the draft-mode cookie a third-party one. Safari drops those unless they are
// `Partitioned` (kept for this site inside this Studio only; Safari 26.2+), and
// next-sanity does not set that, so the cookie is written again with it.
// Without the cookie the frame shows the published page and the Studio reports
// "Unable to connect to visual editing".
export async function GET(request) {
  try {
    return await enableDraftMode(request);
  } finally {
    // `finally`, because success ends in a thrown redirect
    if (process.env.NODE_ENV === "production" && (await draftMode()).isEnabled) {
      const jar = await cookies();
      jar.set({
        name: "__prerender_bypass",
        value: jar.get("__prerender_bypass")?.value,
        httpOnly: true,
        path: "/",
        secure: true,
        sameSite: "none",
        partitioned: true,
      });
    }
  }
}
```

```js
// app/api/draft-mode/disable/route.js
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
```

After the enable route succeeds, the browser carries Next.js' `__prerender_bypass`
cookie: every subsequent request renders dynamically and `draftMode()` reports
enabled.

---

## 5. One fetch helper, two read paths

`defineLive` (from `next-sanity/live`) produces two things:

- **`liveFetch`** — reads drafts, uncached, with stega, while draft mode is on;
- **`<SanityLive />`** — a client component connected to the **Live Content
  API**: when a document changes, the page is re-rendered with the new data.

```js
// live.js
import { defineLive } from "next-sanity/live";
import { client, readToken, studioUrl } from "./client";
import { stegaFilter } from "./stegaFilter";

// The live preview read path: drafts, uncached, every text carrying an
// invisible pointer to its field in the Studio (stega). Used only while Next's
// draft mode is on (see sanityFetch.js).
//
// `stega.studioUrl` on the client is what lets `liveFetch` turn stega on.
const liveClient = client.withConfig({
  stega: { studioUrl, filter: stegaFilter },
});

export const { sanityFetch: liveFetch, SanityLive } = defineLive({
  client: liveClient,
  // Lets the server read drafts
  serverToken: readToken,
  // Handed to the browser only while draft mode is on, for the connection
  // that streams draft edits
  browserToken: readToken,
});
```

Pages only ever call this:

```js
// sanityFetch.js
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
```

`generateStaticParams` runs at build time, outside a request, where `draftMode()`
is not available: use the plain `client.fetch` there.

---

## 6. Published content: fresh right after Publish

Visitors read through `published.js`: Sanity's CDN plus Next's cache, 60 seconds.
A **webhook** makes a publish visible at once by calling `/api/revalidate`, which
verifies the signature and drops the cache of the whole site.

There is a trap: Sanity's CDN may answer the first request after a publish with
the *old* content, and the freshly dropped page would cache it again. So every
query carries a `contentVersion` parameter that changes with each publish. The
query's URL changes, and the CDN has to fetch the current content.

```js
// published.js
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
```

The route itself: `frontend/src/app/api/revalidate/route.js`. Setting up the
webhook: README.md.

---

## 7. The layout: everything the preview adds

```jsx
// app/layout.js
export default async function RootLayout({ children }) {
  const { isEnabled: isDraft } = await draftMode();
  return (
    <html lang="en">
      <body>
        {children}
        {isDraft && <DraftMode />}
      </body>
    </html>
  );
}
```

```jsx
// DraftMode.jsx
import { VisualEditing } from "next-sanity/visual-editing";

import { SanityLive } from "@/lib/sanity/live";
import DraftModeGuard from "./DraftModeGuard";
import EditToggle from "./EditToggle";
import "./DraftMode.scss";

// Everything the live preview adds to a page. The root layout renders it only
// while draft mode is on (inside the Studio's Presentation tool), so a
// visitor's page carries none of it: no connection, no overlays, no token.
//
// - <SanityLive>: the connection to Sanity that re-renders the page as the
//   editor types
// - <VisualEditing>: reads the invisible pointers in the texts, draws the
//   click-to-edit frames and talks to the Studio around the page
// - <DraftModeGuard>: leaves draft mode when the page is opened on its own
// - <EditToggle>: the badge that switches the click-to-edit frames off and on
export default function DraftMode() {
  return (
    <>
      <SanityLive />
      <VisualEditing />
      <DraftModeGuard />
      <EditToggle />
    </>
  );
}
```

### The "Click to edit" badge

With overlays on, a click on a link opens its field instead of following it. The
badge (`EditToggle.jsx`) switches the overlays off, so the site behaves like the
real one, and back on; drafts and live updates stay. It is the same switch as
"Edit" in the Studio toolbar, and the two stay in sync. `<VisualEditing>` has no
API for it, so the badge presses its hotkey (Cmd/Ctrl+\) and listens to every
other way of toggling. Re-check on a major update of `next-sanity`.

It replaces the usual "exit draft mode" link: leaving draft mode *inside* the
Studio only cuts the preview off until the Studio is reloaded.

### Locking draft mode to the Presentation tool

The draft-mode cookie survives after the editor closes the Studio. Anyone
reusing that browser can open the site in a normal tab and still see
drafts (URL params like `?sanity-preview-perspective=drafts` also stay active
while the cookie lives — they select *which* perspective a draft-mode fetch
uses, but only have effect while draft mode is enabled). If drafts should be
visible **only inside the Studio**, add a guard that auto-exits draft mode
whenever the page runs standalone:

```jsx
// DraftModeGuard.jsx
"use client";
import { useEffect } from "react";
import { useVisualEditingEnvironment } from "next-sanity/hooks";

export default function DraftModeGuard() {
  // "presentation-iframe" / "presentation-window" → inside the Studio
  // null → still handshaking (don't act yet) · "standalone" → a plain tab
  const environment = useVisualEditingEnvironment();

  useEffect(() => {
    if (environment !== "standalone") return;
    // Debounced: a slow Studio handshake can report "standalone" briefly
    // before flipping to "presentation-iframe"; the cleanup cancels this.
    const timeout = setTimeout(() => {
      const url = new URL("/api/draft-mode/disable", window.location.origin);
      url.searchParams.set("redirect", window.location.pathname);
      window.location.replace(url); // exit drafts, reload the published page
    }, 2000);
    return () => clearTimeout(timeout);
  }, [environment]);

  return null;
}
```

The hook needs `<VisualEditing />` mounted (it reports where that component is
running). Inside the iframe the environment resolves to `"presentation-iframe"`
after the postMessage handshake — it stays `null` while connecting, so the
guard never misfires during load.

`<VisualEditing />` does two jobs inside the Presentation iframe:

- reads the stega metadata out of the rendered strings and draws the
  click-to-edit overlays on top of them;
- keeps a `postMessage` channel with the Studio, so field edits are applied to
  the page optimistically (before the API round-trip) and navigation inside
  the iframe updates the Studio's URL and document selection.

---

## 8. The Studio side: Presentation tool

```js
// presentation.js
import {defineDocuments, defineLocations, presentationTool} from 'sanity/presentation'
import {createPresentationHeader} from './components/PresentationHeader'

// The live preview ("Presentation" tab): the website inside the Studio,
// showing drafts, every text clickable. How it works end to end:
// ../HOW-LIVE-PREVIEW-WORKS.md
//
// The site serves drafts only after the Studio switches its draft mode on
// (`previewMode.enable`, a signed request), so the preview can be the live
// site itself: visitors of the same address keep seeing published content.

// Where a document is used ("Used on N pages" above its form).
const locations = {
  demoPage: defineLocations({locations: [{title: 'Demo Page', href: '/'}]}),
  // `select` is required for `resolve` to run at all
  note: defineLocations({
    select: {title: 'title', slug: 'slug.current'},
    resolve: (doc) =>
      doc?.slug
        ? {
            locations: [
              {title: doc.title || 'Note', href: `/notes/${doc.slug}`},
              {title: 'Demo Page', href: '/'},
            ],
          }
        : {locations: [], message: 'The page appears once the note has a slug'},
  }),
}

// The other direction: which document opens beside the page the editor
// navigated to in the preview.
const mainDocuments = defineDocuments([
  {route: '/', filter: '_type == "demoPage"'},
  {route: '/notes/:slug', filter: '_type == "note" && slug.current == $slug'},
])

export const presentation = ({previewUrl, websiteUrl}) =>
  presentationTool({
    previewUrl: {
      initial: previewUrl,
      previewMode: {
        enable: '/api/draft-mode/enable',
        disable: '/api/draft-mode/disable',
      },
    },
    // Sites the preview may show: any local port, plus the two addresses from
    // the config. A top-level option — inside `previewUrl` it is ignored.
    allowOrigins: [
      ...new Set([
        'http://localhost:*',
        ...[previewUrl, websiteUrl]
          .map((url) => new URL(url).origin)
          .filter((origin) => !origin.startsWith('http://localhost')),
      ]),
    ],
    resolve: {mainDocuments, locations},
    components: {
      // "View live" in the toolbar and the 75% scale of the preview.
      // `unstable_header` is the only hook Sanity gives for it — re-check on
      // a major upgrade.
      unstable_header: {component: createPresentationHeader(websiteUrl)},
    },
  })
```

- **`locations`**: document → pages ("Used on N pages" above the form).
- **`mainDocuments`**: page → document. Follow a link in the preview, and the
  Studio opens the document of the page you land on.
- **`allowOrigins`** is a top-level option. Inside `previewUrl` it is silently
  ignored.

### The toolbar: "View live" and the 75% scale

The Studio's own open-in-new-tab button always targets the preview address.
`components/PresentationHeader.jsx` hides it and adds **View live**, which opens
the published page. The same button sits next to Publish
(`actions/openPreview.js`); it is disabled until the document is published.

The header also carries a `<style>` that shows the site at **75% scale**: the
iframe is laid out at 133% and scaled back, so in a narrow preview column the
site still renders its desktop layout. The phone view is left alone.

`components.unstable_header` is the only hook Sanity gives for this, and the CSS
follows Sanity's markup (checked on v6.28). When it stops matching, the tab just
looks like the default one.

### Which site the tab shows

```js
// sanity.config.js
const PREVIEW_URL =
  process.env.SANITY_STUDIO_PREVIEW_URL || (isLocalStudio ? 'http://localhost:3000' : WEBSITE_URL)
```

A Studio on localhost previews the local site, a deployed one the live site.

### The round trip

The full round trip when an editor opens the Presentation tool:

1. Studio asks the Sanity API for a short-lived **preview secret**.
2. Studio loads `PREVIEW_URL + /api/draft-mode/enable?sanity-preview-secret=…`
   in the iframe.
3. The site's enable route verifies the secret via the API (using its token),
   enables **draft mode**, and redirects to the requested page.
4. The page renders with `perspective: "drafts"` + **stega** strings.
5. `<VisualEditing />` connects back to the Studio; overlays appear.
6. The editor types in a field → Studio patches the draft → the change reaches
   the page instantly (optimistic patch through the bridge + a live event
   revalidating the fetch).
7. The editor hits **Publish** → the draft becomes the published version → the
   webhook drops the site's cache (§6) → visitors see it on their next request.

---

## 9. Click-to-edit: stega, and what it cannot reach

Stega appends **invisible unicode characters** to strings. Shown as text that is
harmless, but the string no longer equals what was typed into the CMS.

### Which strings get a pointer: one filter

Instead of cleaning values in every component, decide once, by the name the query
gives the value. Addresses and switches stay clean:

```js
// stegaFilter.js
// Which strings of a preview response get a click-to-edit pointer (stega).
//
// Stega appends invisible characters to a string. Shown as text that is
// harmless, and it is what makes the text clickable in the Presentation tool.
// A string the code *reads* — an address, a switch, a colour — must stay
// exactly what the editor typed, so those are left alone here, once, instead
// of being cleaned in every component.
//
// Sanity's own rule (`filterDefault`) judges by the name of the field in the
// SCHEMA: it skips URLs, dates, slugs, `email`, `href`… This one adds the name
// the QUERY gives the value, so a field called `whatever` projected as `url`
// is covered too. A new switch: name it `id` / `key`, or add its name here.
const NOT_TEXT = new Set([
  "url",
  "href",
  "slug",
  "email",
  "placeholder",
  "id",
  "key",
]);

export function stegaFilter(props) {
  const last = props.resultPath.at(-1);
  if (typeof last === "string" && NOT_TEXT.has(last)) return false;

  return props.filterDefault(props);
}
```

Still clean by hand, with `stegaClean` from `next-sanity`, where *displayed* text
goes somewhere machines read it: `<title>` and meta tags, `alt`, `aria-label`,
JSON-LD, comparisons.

### Images: `data-sanity`

An image has nowhere to hide a pointer, so the query names its field and the
component puts it on the element. Without this, a click on a photo lands on
whatever text is in its `alt`.

```js
// editProjection.js
import { createDataAttribute } from "next-sanity";

// Click-to-edit for things that are not text. A text carries its own pointer
// to its field (stega); an image has nowhere to hide one, so the query names
// the field and the component puts it on the element as `data-sanity`.
//
// In a query:
//   "imageEdit": ${editProjection("cover")}
// Inside an array's projection (`^` is the document):
//   "imageEdit": ${editItemProjection("gallery", "image")}
// In the component:
//   <span {...editAttribute(item.imageEdit)}>…</span>
//
// Only in the live preview: for visitors `$preview` is false, the value is
// null and no attribute is rendered.

/** A field of the document itself. */
export const editProjection = (field) => /* groq */ `select($preview => {
    "id": _id,
    "type": _type,
    "path": "${field}"
  })`;

/** The field `field` of the current item of the array at `arrayPath`. */
export const editItemProjection = (arrayPath, field) => /* groq */ `select($preview => {
    "id": ^._id,
    "type": ^._type,
    "path": "${arrayPath}[_key==\\"" + _key + "\\"].${field}"
  })`;

/** Props for the element: `{ "data-sanity": … }`, or nothing outside the preview. */
export function editAttribute(edit) {
  if (!edit?.id) return {};
  return { "data-sanity": createDataAttribute(edit).toString() };
}
```

### Links the editor should be able to follow

An overlay takes the click of the link under it. The note cards on the home page
are cleaned as a whole (`stegaClean(data.notes)` in `app/page.js`): a click opens
the note's page, the Studio follows, and the note is edited there.

---

## 10. Images: the editor's crop

`asset->url` is always the untouched original, so a crop made in the Studio is
lost unless the query turns it into the Image API's `rect` parameter.
`imageProjection.js` does that and reports the cropped width and height.
`imageLoader.js` makes `next/image` load every size straight from Sanity's CDN.

The site never reads `hotspot`, so `plugins/cropOnlyImageTool.jsx` hides the
hotspot circle in the Studio's image editor.

---

## 11. Deployment checklist

**Site:**

- `SANITY_API_READ_TOKEN` (viewer role is enough)
- `NEXT_PUBLIC_SANITY_STUDIO_URL` = the address of the deployed Studio
- `SANITY_REVALIDATE_SECRET` = the secret of the publish webhook

**Studio:**

- `SANITY_STUDIO_WEBSITE_URL`, if the site's address differs from the default in
  `sanity.config.js`
- The deployed Studio's origin in the project's **CORS origins**, with
  credentials allowed (manage.sanity.io → API → CORS)

**Common failures:**

| Symptom | Cause |
|---|---|
| 401 / "Invalid secret" in the preview | The site has no `SANITY_API_READ_TOKEN`, or it belongs to another project |
| "Blocked preview URL … origin is not allowed" | Origin missing from `allowOrigins` (top-level option of `presentationTool`) |
| No overlays and no badge | The draft-mode cookie was not set: the browser blocks third-party cookies for the site. The enable route marks it `Partitioned` for this reason; Safari needs 26.2 or newer |
| The preview hangs on "Connecting" | A different site runs on that port |
| Overlays, but edits don't appear live | The fetch bypasses `sanityFetch` |
| A text is not clickable | It is assembled in GROQ (concatenation, a literal), or its key is in `NOT_TEXT` |
| Logic or styling breaks only in the preview | A string with stega is compared or used as a class: add its key to `NOT_TEXT` |
| Published, but the site shows old content for up to a minute | The webhook is missing or its secret differs |

---

## 12. Minimal dependency list

```jsonc
// Next.js site
{
  "dependencies": {
    "next": "^16",
    "next-sanity": "^13",          // client, defineLive, draft-mode, visual editing
    "@portabletext/react": "^6",   // rich text rendering
    "react": "^19",
    "react-dom": "^19"
  }
}
```

```jsonc
// Studio (separate package)
{
  "dependencies": {
    "sanity": "^6",                // includes sanity/presentation
    "@sanity/vision": "^6",
    "react": "^19",
    "react-dom": "^19",
    "styled-components": "^6"
  }
}
```

That's the whole system: one deployment, two read paths behind one fetch helper,
three routes, one component in the layout, and one Studio plugin.
