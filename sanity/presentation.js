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
