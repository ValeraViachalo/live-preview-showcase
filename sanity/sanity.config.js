import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {visionTool} from '@sanity/vision'
import {schemaTypes, singletonTypes} from './schemaTypes'
import {structure} from './structure'
import {createOpenPreviewAction, PREVIEWABLE_TYPES} from './actions/openPreview'
import {cropOnlyImageTool} from './plugins/cropOnlyImageTool'
import {presentation} from './presentation'

// The live website: where "View live" leads.
const WEBSITE_URL =
  process.env.SANITY_STUDIO_WEBSITE_URL || 'https://live-preview-showcase.vercel.app'

// The site the "Presentation" tab shows. It is the same site: it serves drafts
// only to the Studio. A Studio opened on localhost previews the local site, a
// deployed Studio the live one; SANITY_STUDIO_PREVIEW_URL overrides both
// (another port, a branch deploy).
const isLocalStudio =
  typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)
const PREVIEW_URL =
  process.env.SANITY_STUDIO_PREVIEW_URL || (isLocalStudio ? 'http://localhost:3003' : WEBSITE_URL)

// One instance: Sanity tells actions apart by identity
const openPreviewAction = createOpenPreviewAction(WEBSITE_URL)

export default defineConfig({
  name: 'default',
  title: 'demo-live-preview',

  projectId: 'ae8lt18j',
  dataset: 'production',

  plugins: [
    structureTool({structure}),
    visionTool(),
    presentation({previewUrl: PREVIEW_URL, websiteUrl: WEBSITE_URL}),
    // Hides the hotspot circle in the image editor — the site derives its
    // crops from `crop` alone and never reads `hotspot`.
    cropOnlyImageTool(),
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
