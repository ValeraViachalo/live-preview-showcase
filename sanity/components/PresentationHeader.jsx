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

// Sanity's built-in open-in-new-tab button renders as `<a rel="opener"
// target="_blank">` and always targets the preview origin (PREVIEW_URL),
// which can't be repointed. Hide it so only "View live" (→ WEBSITE_URL)
// remains. The selector is scoped to this header so it can't affect links
// elsewhere in the Studio, and "View live" is a <button> (no rel/href), so
// it's untouched.
const HIDE_NATIVE_OPEN_CSS =
  '[data-view-live-header] a[rel="opener"][target="_blank"]{display:none!important;}'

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
        <style>{HIDE_NATIVE_OPEN_CSS}</style>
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
