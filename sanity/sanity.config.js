import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {presentationTool, defineLocations} from 'sanity/presentation'
import {visionTool} from '@sanity/vision'
import {schemaTypes, singletonTypes} from './schemaTypes'
import {structure} from './structure'
import {createOpenPreviewAction} from './actions/openPreview'
import {createPresentationHeader} from './components/PresentationHeader'

// URL the Presentation tool loads in its iframe for live editing. This is the
// Next.js front-end (dev server by default); override for a deployed preview.
const PREVIEW_URL = process.env.SANITY_STUDIO_PREVIEW_URL || 'http://localhost:3000'

// Public website opened by the "View live" button — the live/published site,
// deliberately separate from PREVIEW_URL. In production these are two
// deployments of the same codebase (see NEXT_PUBLIC_MODE in the front-end);
// in the local demo both point at the same dev server, which shows published
// content in a plain tab (DraftModeGuard exits draft mode outside the Studio).
const WEBSITE_URL = process.env.SANITY_STUDIO_WEBSITE_URL || 'http://localhost:3000'

// Document types that map to a public page, so they get the "View live"
// button. Keep in sync with resolve.locations and actions/openPreview.js.
const PREVIEWABLE_TYPES = ['demoPage']

// Stable action instance (the host never changes at runtime).
const openPreviewAction = createOpenPreviewAction(WEBSITE_URL)

export default defineConfig({
  name: 'default',
  title: 'demo-live-preview',

  projectId: 'ae8lt18j',
  dataset: 'production',

  plugins: [
    structureTool({structure}),
    visionTool(),
    presentationTool({
      previewUrl: {
        initial: PREVIEW_URL,
        // Endpoints on the FRONT-END that switch Next.js draft mode on/off.
        // The Presentation tool calls "enable" (signed URL) when it opens the
        // iframe, so the front-end starts serving draft content + stega.
        previewMode: {
          enable: '/api/draft-mode/enable',
          disable: '/api/draft-mode/disable',
        },
        allowOrigins: ['http://localhost:*'],
      },
      resolve: {
        // "Used on one page" link on the document → opens the page in the
        // Presentation iframe. The demo has a single route, so the locations
        // are static. (In Sanity v6 a resolver object requires `select`; a
        // plain DocumentLocationsState is the way to declare fixed locations.)
        locations: {
          demoPage: defineLocations({
            locations: [{title: 'Demo Page', href: '/'}],
          }),
        },
      },
      components: {
        // Adds a "View live" button to the Presentation toolbar that opens
        // WEBSITE_URL for the page being previewed (the built-in open button
        // targets PREVIEW_URL and is hidden by the custom header).
        unstable_header: {component: createPresentationHeader(WEBSITE_URL)},
      },
    }),
  ],

  schema: {
    types: schemaTypes,
    // Prevent users from creating or duplicating singleton documents.
    templates: (templates) =>
      templates.filter(({schemaType}) => !singletonTypes.includes(schemaType)),
  },

  document: {
    actions: (input, context) => {
      // Hide destructive actions on singletons — the document must keep its
      // fixed ID for the structure pane and front-end query to find it.
      const actions = singletonTypes.includes(context.schemaType)
        ? input.filter(({action}) => !['duplicate', 'delete', 'unpublish'].includes(action))
        : input

      // Add "View live" for any document that maps to a public page.
      return PREVIEWABLE_TYPES.includes(context.schemaType)
        ? [...actions, openPreviewAction]
        : actions
    },
  },
})
