import {definePlugin} from 'sanity'

// Turns Sanity's "Hotspot & Crop" editor into a crop-only tool.
//
// Why: the front end derives `rect=` from `crop` alone and never reads
// `hotspot` (see frontend/src/lib/sanity/imageProjection.js in this
// repo), so the circle is a control that changes nothing. Editors kept
// adjusting it and expecting the site to follow.
//
// Why CSS: `options.hotspot` is only `boolean | {previews}` — there is no
// supported way to keep the crop rectangle while dropping the circle, and
// setting `hotspot: false` removes the whole editor, cropping included.
//
// How the tool is built (one SVG, children in paint order):
//   <image opacity=".25">                    the image outside the crop
//   <svg data-handle="crop">                 clipped to the crop rectangle
//     <image>                                  full-brightness copy
//     <rect fill="rgba(0,0,0,.5)">             scrim over the crop area
//     <rect fill="transparent" data-handle="crop">  hit area
//   <defs><clipPath><ellipse>                hotspot clip path
//   <image clip-path="url(#…)">              hotspot "spotlight"
//   <g> <ellipse data-handle="hotspot"> + <g><circle data-handle="hotspotHandle"><circle>
//   <g> 6 × <line>                           dashed guides through the hotspot
//   <g> crop outline + <g data-handle="crop-*"> handles
//
// Hiding the spotlight alone would leave the crop area sitting under the 50%
// scrim, so the scrim goes too — the crop then reads at full brightness, which
// is what the rectangle is actually for.
//
// Caveat: this targets Studio internals. `autoUpdates: true` in sanity.cli.js
// means the runtime is served from Sanity's CDN and can change without any
// change here. The failure mode is soft — the selectors stop matching and the
// circle simply comes back; nothing breaks.
const CROP_ONLY_CSS = `
/* :has() scopes every rule to the one SVG that owns a hotspot handle. */
svg:has([data-handle="hotspot"]) > image[clip-path],
svg:has([data-handle="hotspot"]) > g:has(> [data-handle="hotspot"]),
svg:has([data-handle="hotspot"]) > g:has(> line) {
  display: none !important;
}

svg:has([data-handle="hotspot"]) svg[data-handle="crop"] > rect:not([data-handle]) {
  display: none !important;
}
`

export const cropOnlyImageTool = definePlugin({
  name: 'crop-only-image-tool',
  studio: {
    components: {
      layout: (props) => (
        <>
          <style>{CROP_ONLY_CSS}</style>
          {props.renderDefault(props)}
        </>
      ),
    },
  },
})
