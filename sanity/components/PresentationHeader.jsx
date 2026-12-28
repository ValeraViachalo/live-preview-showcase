import React from 'react'
import {Button, Flex} from '@sanity/ui'
// @sanity/icons v5: per-icon entry point (flat named exports were removed).
import {LaunchIcon} from '@sanity/icons/Launch'
import {usePresentationParams} from 'sanity/presentation'

// `preview` can be an absolute URL (when the preview origin is remote) or a
// bare path. Reduce it to the path + any non-Sanity query params, so it
// appends cleanly to WEBSITE_URL without duplicating the origin or leaking
// the sanity-preview-* params into the live link.
function toLivePath(preview) {
  if (!preview) return '/'
  let url
  try {
    // Dummy base lets both absolute and relative inputs parse the same way.
    url = new URL(preview, 'http://_')
  } catch {
    return '/'
  }
  for (const key of [...url.searchParams.keys()]) {
    if (key.startsWith('sanity-')) url.searchParams.delete(key)
  }
  const search = url.searchParams.toString()
  return `${url.pathname}${search ? `?${search}` : ''}`
}

// Styles for the whole "Presentation" tab. They live in a <style> inside the
// toolbar, so they exist only while the tab is open. The selectors follow
// Sanity's own markup (checked on v6.28): re-check on a major upgrade. When
// they stop matching, the tab simply looks like Sanity's default again.
//
// 1. Sanity's own open-in-new-tab button (<a rel="opener" target="_blank">)
//    always opens the preview address. Hidden together with the cell it sits
//    in (the link alone would leave an empty box), so the only way out is
//    "View live", which opens the published site.
//
// 2. The site is shown at 75% scale: the frame is laid out a third wider and
//    taller than its place (100% / 0.75) and scaled back, so the site sees a
//    wider window than the preview column really is and renders its desktop
//    layout. Only the full-width frame: in the phone view Sanity gives it a
//    fixed width, and it stays as it is. Absolute, because its parent centers
//    it: a frame wider than the parent would be centered half out of view.
const PREVIEW_CSS = `
[data-view-live-header] span[data-ui="Card"]:has(> span a[rel="opener"][target="_blank"]) {
  display: none !important;
}
iframe[style*="width: 100%"] {
  position: absolute !important;
  top: 0 !important;
  left: 0 !important;
  width: calc(100% / 0.75) !important;
  height: calc(100% / 0.75) !important;
  max-width: none !important;
  max-height: none !important;
  transform: scale(0.75) !important;
  transform-origin: 0 0 !important;
}
`

// Custom Presentation toolbar. Renders Sanity's default header (minus the
// built-in open button, hidden via the CSS above) and appends a "View live"
// button that opens the *published* site (WEBSITE_URL) at the page currently
// being previewed.
//
// Wired through components.unstable_header — the only hook Sanity exposes for
// this. That API is unstable, so revisit on major Sanity upgrades.
export function createPresentationHeader(baseUrl) {
  // Strip trailing slashes so `origin + '/path'` never doubles up.
  const origin = baseUrl.replace(/\/+$/, '')

  function PresentationHeader(props) {
    const {preview} = usePresentationParams()
    const href = `${origin}${toLivePath(preview)}`

    return (
      <Flex align="center" flex={1} data-view-live-header="">
        <style>{PREVIEW_CSS}</style>
        <Flex flex={1}>{props.renderDefault(props)}</Flex>
        <Button
          icon={LaunchIcon}
          text="View live"
          mode="bleed"
          fontSize={1}
          padding={3}
          title={`Open ${href}`}
          onClick={() => window.open(href, '_blank', 'noopener,noreferrer')}
        />
      </Flex>
    )
  }

  PresentationHeader.displayName = 'PresentationHeader'
  return PresentationHeader
}
