// @sanity/icons v5 (bundled with Sanity v6) dropped the flat named exports
// (`{LaunchIcon} from '@sanity/icons'`) — each icon now lives in its own
// entry point.
import {LaunchIcon} from '@sanity/icons/Launch'

// Fixed front-end routes for the demo's documents. In a bigger project this
// map mirrors `resolve.locations` in sanity.config.js (and slug-based types
// resolve their path from the document instead).
const PATHS = {
  demoPage: '/',
}

// Document action that opens the published page on the public website. The
// base URL is injected from sanity.config.js so the host lives in a single
// variable, deliberately separate from PREVIEW_URL used by the Presentation
// tool: "View live" shows what visitors see, not the draft preview.
export function createOpenPreviewAction(baseUrl) {
  // Strip trailing slashes so `origin + '/path'` never doubles up.
  const origin = baseUrl.replace(/\/+$/, '')

  function OpenPreviewAction(props) {
    const path = PATHS[props.type] || null
    const href = path ? `${origin}${path}` : null

    return {
      label: 'View live',
      icon: LaunchIcon,
      // No public URL for this type — keep the button visible but disabled
      // so editors understand why nothing opens.
      disabled: !href,
      title: href ? `Open ${href}` : 'This document has no public URL',
      onHandle: () => {
        if (href) window.open(href, '_blank', 'noopener,noreferrer')
        props.onComplete?.()
      },
    }
  }

  OpenPreviewAction.action = 'openPreview'
  OpenPreviewAction.displayName = 'OpenPreviewAction'
  return OpenPreviewAction
}
