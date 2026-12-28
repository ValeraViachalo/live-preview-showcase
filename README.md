# live-preview — minimal Sanity live preview demo

A stripped-down, self-contained replica of the NESSE live-preview setup:
a home page (title, subtitle, text, masonry grid, notes, footer) and a page per
note in the NESSE design language, editable live through the Sanity Presentation tool.

**How the mechanism works → [HOW-LIVE-PREVIEW-WORKS.md](./HOW-LIVE-PREVIEW-WORKS.md)**
(self-contained, generic snippets — hand it to anyone without NESSE context).

## Layout

```
live-preview/
├── frontend/   Next.js 16 site (port 3000) — next-sanity v13, GT Alpina, SCSS scaling system
├── sanity/     Sanity Studio v6 (port 3333) — project ae8lt18j, "demoPage" singleton + "note" documents
└── HOW-LIVE-PREVIEW-WORKS.md
```

## Run it

```bash
# 1. Studio
cd sanity && npm install && npm run dev        # → http://localhost:3333

# 2. Front-end (separate terminal)
cd frontend && npm install && npm run dev      # → http://localhost:3000
```

`frontend/.env.local` holds the project id and a read-only API token. If you're
starting from a fresh checkout, copy
`.env.example` → `.env.local` and create a token:

```bash
cd sanity && npx sanity tokens add "read" --role viewer
```

## Try the live preview

1. Open http://localhost:3333 and log in.
2. Open the **Presentation** tab. The site loads inside the Studio in draft mode,
   with a green "Click to edit: on" badge in the corner.
3. Click any text or image → the matching field opens beside the page.
4. Type → the page updates as you type.
5. Click a note card → its page opens, and the Studio follows to that note.
6. Click the badge → links and buttons work as on the real site. Again → editing.
7. **Publish** to make the change visible to visitors.

If port 3000 is taken, start the Studio with the site's actual address:
`SANITY_STUDIO_PREVIEW_URL=http://localhost:3001 npm run dev`.

## One deployment

The same deployed site serves visitors (published, static) and the Studio
(drafts). Only the Studio can turn draft mode on. Environment variables of the
deployed site:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET` | as in `.env.example` |
| `SANITY_API_READ_TOKEN` | viewer token |
| `NEXT_PUBLIC_SANITY_STUDIO_URL` | address of the deployed Studio |
| `SANITY_REVALIDATE_SECRET` | secret of the webhook below |

`NEXT_PUBLIC_MODE` is no longer used and can be removed.

## Publish webhook

Without it a published change reaches visitors within a minute; with it, at once.
At manage.sanity.io → the project → API → Webhooks, create:

- **URL** `https://live-preview-showcase.vercel.app/api/revalidate`
- **Dataset** `production`, **trigger on** create, update, delete
- **Filter** `_type in ["demoPage", "note"]`
- **Projection** `{_id, _type}`
- **HTTP method** POST, drafts and versions off
- **Secret** any long random string, the same as `SANITY_REVALIDATE_SECRET`

## Content

The dataset was seeded from `sanity/seed/production.ndjson` (6 placeholder
images, the demo page and two notes). Re-seeding **overwrites** these documents:

```bash
cd sanity && npx sanity dataset import seed/production.ndjson --dataset production --replace
```
