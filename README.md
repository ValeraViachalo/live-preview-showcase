# live-preview — minimal Sanity live preview demo

A stripped-down, self-contained replica of the NESSE live-preview setup:
one page (title, subtitle, text, masonry grid, footer) in the NESSE design
language, editable live through the Sanity Presentation tool.

**How the mechanism works → [HOW-LIVE-PREVIEW-WORKS.md](./HOW-LIVE-PREVIEW-WORKS.md)**
(self-contained, generic snippets — hand it to anyone without NESSE context).

## Layout

```
live-preview/
├── frontend/   Next.js 16 site (port 3000) — next-sanity v13, GT Alpina, SCSS scaling system
├── sanity/     Sanity Studio v6 (port 3333) — project ae8lt18j, "demoPage" singleton
└── HOW-LIVE-PREVIEW-WORKS.md
```

## Run it

```bash
# 1. Studio
cd sanity && npm install && npm run dev        # → http://localhost:3333

# 2. Front-end (separate terminal)
cd frontend && npm install && npm run dev      # → http://localhost:3000
```

`frontend/.env.local` already contains the project id, a read-only API token
and the mode switch. If you're starting from a fresh checkout, copy
`.env.example` → `.env.local` and create a token:

```bash
cd sanity && npx sanity tokens add "read" --role viewer
```

## Try the live preview

1. Open http://localhost:3333 and log in.
2. Open the **Presentation** tab (top bar). The site loads in an iframe in
   draft mode — a green "draft mode" badge shows bottom-right.
3. Click any text or image on the page → the matching field opens on the left.
4. Type → the page updates as you type.
5. **Publish** to make the change visible on the plain http://localhost:3000.

## The env switch

`frontend/.env.local`:

```bash
NEXT_PUBLIC_MODE=preview-mode   # preview deployment: draft routes + live fetch + overlays
# NEXT_PUBLIC_MODE=production   # plain public site: published content only, everything else off
```

Flip it, restart `npm run dev`, and the same codebase becomes a plain
production site: `/api/draft-mode/enable` 404s and no preview code runs.

## Content

The dataset was seeded from `sanity/seed/production.ndjson` (6 placeholder
images + the demo page). Re-seed anytime:

```bash
cd sanity && npx sanity dataset import seed/production.ndjson --dataset production --replace
```
