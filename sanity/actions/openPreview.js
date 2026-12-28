// @sanity/icons v5 (bundled with Sanity v6) dropped the flat named exports
// (`{LaunchIcon} from '@sanity/icons'`) — each icon now lives in its own
// entry point.
import {LaunchIcon} from '@sanity/icons/Launch'

// Document type → path on the site; null while the document has no address.
// Mirrors `locations` in presentation.js.
const PATHS = {
  demoPage: () => '/',
  note: (doc) => (doc?.slug?.current ? `/notes/${doc.slug.current}` : null),
}

// Types that have a page of their own: these get the button
export const PREVIEWABLE_TYPES = Object.keys(PATHS)

// "View live" next to Publish: the page on the live website — the published
// one; the draft is in the "Presentation" tab.
export function createOpenPreviewAction(baseUrl) {
  // Strip trailing slashes so `origin + '/path'` never doubles up.
  const origin = baseUrl.replace(/\/+$/, '')

  function OpenPreviewAction(props) {
    // The published address: a slug changed in a draft is not live yet
    const path = PATHS[props.type]?.(props.published)
    const href = path ? `${origin}${path}` : null

    return {
      label: 'View live',
      icon: LaunchIcon,
      // No public page yet: visible but disabled, so it is clear why
      disabled: !href,
      title: href ? `Open ${href}` : 'The page appears once the document is published',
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
