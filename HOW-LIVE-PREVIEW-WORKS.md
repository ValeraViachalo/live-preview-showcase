# How Sanity Live Preview Works (Next.js App Router)

A self-contained explanation of the live-preview setup used in this demo: a
Sanity Studio with the **Presentation tool** on one side, and a **Next.js App
Router** site using **`next-sanity`** on the other. Editors open the website
*inside* the Studio, click any text or image to jump to the field that produced
it, and watch the page update in real time as they type — while the public
production site keeps serving only published content.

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

## 2. The environment switch: one codebase, two deployments

The same repository is deployed twice:

| Deployment | `NEXT_PUBLIC_MODE` | Behavior |
|---|---|---|
| **Production** (public) | anything else | Published content only, CDN-cached, zero preview machinery. Draft-mode enable route returns 404. |
| **Preview** (used by Studio) | `preview-mode` | Draft-mode routes active, live fetches, visual-editing overlays. |

```bash
# .env — the switch
NEXT_PUBLIC_MODE=preview-mode        # this deployment is the live-preview target
# NEXT_PUBLIC_MODE=production        # …or a plain public site

NEXT_PUBLIC_SANITY_PROJECT_ID=xxxxxxxx
NEXT_PUBLIC_SANITY_DATASET=production
NEXT_PUBLIC_SANITY_STUDIO_URL=http://localhost:3333
SANITY_API_READ_TOKEN=sk...          # read-only "viewer" token
```

```js
// previewMode.js — used everywhere the two deployments must diverge
export const isPreviewMode = () => process.env.NEXT_PUBLIC_MODE === "preview-mode";
```

Why a build-level switch instead of relying on draft mode alone? Because the
preview machinery has a cost even when idle (dynamic rendering, a live
event-source connection, a token available to the browser). Gating it with an
env var means the public deployment compiles all of it away and behaves like a
plain static site.

---

## 3. Two Sanity clients

```js
// client.js
import { createClient } from "next-sanity";

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";
const apiVersion = "2026-03-20";
const readToken = process.env.SANITY_API_READ_TOKEN;
const studioUrl = process.env.NEXT_PUBLIC_SANITY_STUDIO_URL || "http://localhost:3333";

// Published content, CDN-cached. Used for every fetch on the production site.
export const client = createClient({
  projectId, dataset, apiVersion,
  useCdn: true,
  perspective: "published",
  token: readToken,
});

// Draft content, uncached, stega-encoded. Used by the draft-mode enable route.
export const draftClient = createClient({
  projectId, dataset, apiVersion,
  useCdn: false,
  perspective: "drafts",   // sees draft versions of documents
  token: readToken,
  stega: { enabled: true, studioUrl }, // embed "which field made this string" info
});
```

- **`perspective: "published"`** returns only published documents.
- **`perspective: "drafts"`** returns the draft version of a document when one
  exists, falling back to the published version. Requires a token.
- **`stega.studioUrl`** tells the stega encoder where the Studio lives, so the
  invisible metadata can link each string back to an edit URL.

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
import { defineEnableDraftMode } from "next-sanity/draft-mode";
import { NextResponse } from "next/server";
import { draftClient } from "../../../lib/client";
import { isPreviewMode } from "../../../lib/previewMode";

const { GET: enableDraftMode } = defineEnableDraftMode({ client: draftClient });

export async function GET(request) {
  // On the production deployment this endpoint does not exist.
  if (!isPreviewMode()) return new NextResponse("Not found", { status: 404 });
  return enableDraftMode(request); // verifies secret → sets draft-mode cookie
}
```

```js
// app/api/draft-mode/disable/route.js
import { draftMode } from "next/headers";
import { NextResponse } from "next/server";

export async function GET(request) {
  (await draftMode()).disable();
  const url = new URL(request.url);
  return NextResponse.redirect(new URL(url.searchParams.get("redirect") || "/", request.url));
}
```

After the enable route succeeds, the browser carries Next.js' `__prerender_bypass`
cookie: every subsequent request renders dynamically and `draftMode()` reports
enabled.

---

## 5. `defineLive`: one fetch helper for both worlds

`defineLive` (from `next-sanity/live`) produces two things:

- **`sanityFetch`** — a drop-in replacement for `client.fetch` that
  (a) tags every fetch with *sync tags* describing which documents it touched,
  (b) automatically switches to the drafts perspective + stega encoding when
  draft mode is on;
- **`<SanityLive />`** — a client component that opens a connection to the
  **Live Content API**. When any document changes, Sanity pushes an event with
  the affected sync tags, and the component revalidates exactly the fetches
  that used those tags. Published-content changes update the page even
  *outside* draft mode; draft changes stream in while draft mode is on.

```js
// live.js
import { defineLive } from "next-sanity/live";
import { client } from "./client";
import { isPreviewMode } from "./previewMode";

const token = process.env.SANITY_API_READ_TOKEN;
const studioUrl = process.env.NEXT_PUBLIC_SANITY_STUDIO_URL || "http://localhost:3333";

// stega.studioUrl must be present on the client given to defineLive so the
// live fetch can turn stega on when draft mode is enabled.
const liveClient = client.withConfig({ stega: { studioUrl } });

export const { sanityFetch: liveFetch, SanityLive } = defineLive({
  client: liveClient,
  serverToken: token,   // lets server fetches read drafts
  browserToken: token,  // shared with the browser ONLY while draft mode is on
});

// Single entry point for all page-level fetches.
export async function sanityFetch({ query, params = {}, tags = [] }) {
  if (isPreviewMode()) {
    const { data } = await liveFetch({ query, params, tags });
    return data;
  }
  // Production: plain published, CDN-backed read with ISR revalidation.
  return client.fetch(query, params, { next: { revalidate: 60, tags } });
}
```

A page then knows nothing about previewing:

```js
// app/page.js
import { sanityFetch } from "../lib/live";

const PageQuery = /* groq */ `*[_type == "demoPage"][0]{ title, subtitle, text }`;

export const revalidate = 60;

export default async function Page() {
  const data = await sanityFetch({ query: PageQuery, tags: ["demoPage"] });
  return <PageContent data={data} />;
}
```

---

## 6. The layout: overlays, live events, and a draft badge

```jsx
// app/layout.js
import { draftMode } from "next/headers";
import { VisualEditing } from "next-sanity/visual-editing";
import { SanityLive } from "../lib/live";
import { isPreviewMode } from "../lib/previewMode";

export default async function RootLayout({ children }) {
  const previewEnabled = isPreviewMode();
  // Only touch draftMode() on the preview deployment — calling it makes the
  // route dynamic, which the production site should avoid.
  const { isEnabled: isDraft } = previewEnabled
    ? await draftMode()
    : { isEnabled: false };

  return (
    <html lang="en">
      <body>
        {children}
        {previewEnabled && (
          <>
            <SanityLive />      {/* live-content event stream → revalidation */}
            <VisualEditing />   {/* click-to-edit overlays + Studio bridge   */}
            {isDraft && (
              <a href="/api/draft-mode/disable" style={{ position: "fixed", bottom: 8, right: 8 }}>
                draft mode — exit
              </a>
            )}
          </>
        )}
      </body>
    </html>
  );
}
```

### Locking draft mode to the Presentation tool

The draft-mode cookie survives after the editor closes the Studio. Anyone
reusing that browser can open the preview site in a normal tab and still see
drafts (URL params like `?sanity-preview-perspective=drafts` also stay active
while the cookie lives — they select *which* perspective a draft-mode fetch
uses, but only have effect while draft mode is enabled). If drafts should be
visible **only inside the Studio**, add a guard that auto-exits draft mode
whenever the page runs standalone:

```jsx
// DraftModeGuard.jsx — render it in the layout when draft mode is enabled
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

```jsx
{isDraft && <DraftModeGuard />}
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

## 7. The Studio side: Presentation tool

```js
// sanity.config.js
import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { presentationTool, defineLocations } from "sanity/presentation";

const PREVIEW_URL = process.env.SANITY_STUDIO_PREVIEW_URL || "http://localhost:3000";

export default defineConfig({
  projectId: "xxxxxxxx",
  dataset: "production",
  plugins: [
    structureTool(),
    presentationTool({
      previewUrl: {
        initial: PREVIEW_URL,          // what the iframe loads
        previewMode: {
          enable: "/api/draft-mode/enable",   // called (signed) before loading
          disable: "/api/draft-mode/disable",
        },
        allowOrigins: ["http://localhost:*"], // origins allowed to talk back
      },
      resolve: {
        // "Open in Presentation" links on documents: document type → URL(s).
        locations: {
          demoPage: defineLocations({
            resolve: () => ({ locations: [{ title: "Demo Page", href: "/" }] }),
          }),
        },
      },
    }),
  ],
  schema: { types: [/* …your types… */] },
});
```

### A custom "View live" button (preview vs. published site)

With two deployments of the same codebase (§2) there are two URLs an editor
cares about: the **preview** site (what the Presentation iframe loads, drafts)
and the **live** site (what visitors see, published only). The Studio's
built-in open-in-new-tab button always targets the preview origin, so it's
useful to add a "View live" button pointing at the public site. Two places:

**1. In the Presentation toolbar** — via `components.unstable_header`, the only
hook Sanity exposes for extending that toolbar (unstable API, re-check on
major upgrades). It renders the default header, hides the built-in open button
with scoped CSS, and appends a button that opens the live site at the page
currently shown in the iframe:

```jsx
// PresentationHeader.jsx
import {Button, Flex} from '@sanity/ui'
// @sanity/icons v5+ (Sanity v6): per-icon entry points. On v4 and older use
// `import {LaunchIcon} from '@sanity/icons'`.
import {LaunchIcon} from '@sanity/icons/Launch'
import {usePresentationParams} from 'sanity/presentation'

// Reduce the preview URL (absolute or bare path) to path + non-Sanity query
// params, so it appends cleanly to the live origin without leaking
// sanity-preview-* params.
function toLivePath(preview) {
  if (!preview) return '/'
  let url
  try { url = new URL(preview, 'http://_') } catch { return '/' }
  for (const key of [...url.searchParams.keys()]) {
    if (key.startsWith('sanity-')) url.searchParams.delete(key)
  }
  const search = url.searchParams.toString()
  return `${url.pathname}${search ? `?${search}` : ''}`
}

// The built-in open button renders as <a rel="opener" target="_blank"> and
// always targets the preview origin — hide it (scoped to this header only).
const HIDE_NATIVE_OPEN_CSS =
  '[data-view-live-header] a[rel="opener"][target="_blank"]{display:none!important;}'

export function createPresentationHeader(baseUrl) {
  const origin = baseUrl.replace(/\/+$/, '')

  function PresentationHeader(props) {
    const {preview} = usePresentationParams()
    const href = `${origin}${toLivePath(preview)}`
    return (
      <Flex align="center" flex={1} data-view-live-header="">
        <style>{HIDE_NATIVE_OPEN_CSS}</style>
        <Flex flex={1}>{props.renderDefault(props)}</Flex>
        <Button icon={LaunchIcon} text="View live" mode="bleed" fontSize={1}
          padding={3} title={`Open ${href}`}
          onClick={() => window.open(href, '_blank', 'noopener,noreferrer')} />
      </Flex>
    )
  }
  return PresentationHeader
}
```

**2. As a document action** — a "View live" button next to Publish in the
document pane (Structure mode). Map each document type to its public path
(mirror of `resolve.locations`; slug-based types resolve from the document):

```js
// openPreview.js
import {LaunchIcon} from '@sanity/icons/Launch' // '@sanity/icons' on v4 and older

const PATHS = {page: '/'} // type → fixed path; extend for slug-based types

export function createOpenPreviewAction(baseUrl) {
  const origin = baseUrl.replace(/\/+$/, '')

  function OpenPreviewAction(props) {
    const path = PATHS[props.type] || null
    const href = path ? `${origin}${path}` : null
    return {
      label: 'View live',
      icon: LaunchIcon,
      disabled: !href, // visible but disabled when there's no public URL yet
      title: href ? `Open ${href}` : 'This document has no public URL',
      onHandle: () => {
        if (href) window.open(href, '_blank', 'noopener,noreferrer')
        props.onComplete?.()
      },
    }
  }
  OpenPreviewAction.action = 'openPreview'
  return OpenPreviewAction
}
```

Wire both in `sanity.config.js` — note the two distinct URLs:

```js
const PREVIEW_URL = process.env.SANITY_STUDIO_PREVIEW_URL || 'http://localhost:3000'
const WEBSITE_URL = process.env.SANITY_STUDIO_WEBSITE_URL || 'https://www.example.com'
const PREVIEWABLE_TYPES = ['page']
const openPreviewAction = createOpenPreviewAction(WEBSITE_URL) // stable instance

export default defineConfig({
  // …
  plugins: [
    presentationTool({
      previewUrl: {initial: PREVIEW_URL, /* …previewMode… */},
      components: {
        unstable_header: {component: createPresentationHeader(WEBSITE_URL)},
      },
    }),
  ],
  document: {
    actions: (input, context) =>
      PREVIEWABLE_TYPES.includes(context.schemaType)
        ? [...input, openPreviewAction]
        : input,
  },
})
```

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
   production site picks it up on its next revalidation (or instantly, where
   `<SanityLive />` runs).

---

## 8. Stega gotchas (the part everyone trips on)

Stega works by appending **invisible unicode characters** to strings. Rendered
as text that's harmless — but the strings are no longer equal to what you typed
into the CMS. Rules of thumb:

| Using the string for… | Clean it first? |
|---|---|
| Rendering text in JSX | No — cleaning breaks click-to-edit |
| `<PortableText value={…} />` | No — handled internally |
| String comparison, object keys, HTML `id`s, CSS class switches | **Yes** |
| `<title>`, meta descriptions, canonical URLs (SEO) | **Yes — always** |
| URLs you fetch or redirect to | **Yes** |

```js
import { stegaClean } from "next-sanity";

const align = stegaClean(data.align);          // safe to compare now
if (align === "center") { /* … */ }
```

Two practical patterns:

- **Metadata:** fetch with stega disabled (`sanityFetch({ query, stega: false })`
  in `generateMetadata`) or `stegaClean` every value you put into `<head>` —
  stega characters in titles look broken in search results.
- **Clickable cards/lists:** the edit overlay sits on top of the element and can
  swallow clicks, making it impossible to navigate to the card's detail page
  inside the preview. Fix by fetching list queries with `stega: false`, or by
  cleaning just the fields of the clickable items with `stegaClean`.

---

## 9. Deployment checklist

**Preview deployment** (e.g. `https://preview.example.com`):

- `NEXT_PUBLIC_MODE=preview-mode`
- `SANITY_API_READ_TOKEN` set (viewer role is enough)
- `NEXT_PUBLIC_SANITY_STUDIO_URL` pointing at the deployed Studio
- Its URL set as `previewUrl.initial` (and inside `allowOrigins`) in the
  Studio's `presentationTool` config
- Its origin added to the Sanity project's **CORS origins**
  (manage.sanity.io → API → CORS)

**Production deployment** (public site):

- `NEXT_PUBLIC_MODE` unset or anything other than `preview-mode`
- Same read token (used only for server-side published reads, never exposed)
- No Studio configuration points at it — editors never preview against it

**Studio:**

- `previewUrl.previewMode.enable` = `/api/draft-mode/enable` (path on the
  preview site, not an absolute URL)
- The iframe origin(s) listed in `allowOrigins`

**Common failures:**

| Symptom | Cause |
|---|---|
| Iframe shows 404 on load | Enable route gated off — the target isn't running with `NEXT_PUBLIC_MODE=preview-mode` |
| "Invalid secret" (401) | Enable route hit outside the Presentation tool, or the site's token belongs to a different project/dataset |
| Preview loads but no overlays | Stega not enabled: `studioUrl` missing on the client passed to `defineLive`, or `<VisualEditing />` not rendered |
| Overlays but edits don't appear live | `<SanityLive />` missing, or fetches bypass `sanityFetch` |
| Studio console: postMessage/CORS errors | Iframe origin missing from `allowOrigins` and/or the project's CORS list |
| Clicking a card in preview won't navigate | Edit overlay swallows the click — fetch that list with `stega: false` (see §8) |

---

## 10. Minimal dependency list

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

That's the whole system: an env switch, two clients, two routes, one fetch
helper, two components in the layout, and one Studio plugin.
