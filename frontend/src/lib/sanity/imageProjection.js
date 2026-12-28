// Shared GROQ projection for every Sanity image on the site.
//
// Sanity stores the editor's crop on the *image field* (`crop`, as fractions
// of each edge), while `asset->url` always points at the untouched original.
// Projecting `asset->url` alone silently discards the crop.
//
// The Image API applies a crop through `rect=left,top,width,height` in source
// pixels, so the fractions are converted here. The reported width / height
// follow the same rect, because they drive the aspect-ratio boxes.
//
// The pixel maths mirrors @sanity/image-url (rounding `left` / `top` first,
// then deriving width / height from them), so URLs match what the Studio shows.

const DEFAULT_WIDTH = 1200;

/**
 * `{url, placeholder, width, height}` for the image field `field`, or null
 * when it has no asset. `width` is the largest size ever requested
 * (see imageLoader.js).
 */
export function imageProjection(field, { width = DEFAULT_WIDTH } = {}) {
  const assetWidth = `${field}.asset->metadata.dimensions.width`;
  const assetHeight = `${field}.asset->metadata.dimensions.height`;
  const crop = (edge) => `coalesce(${field}.crop.${edge}, 0)`;

  // A crop object is all-zero when nothing was trimmed: no `rect` then
  const isCropped = `(${crop("top")} + ${crop("right")} + ${crop("bottom")} + ${crop("left")}) > 0`;

  const left = `round(${crop("left")} * ${assetWidth})`;
  const top = `round(${crop("top")} * ${assetHeight})`;
  const cropWidth = `round(${assetWidth} - ${crop("right")} * ${assetWidth} - ${left})`;
  const cropHeight = `round(${assetHeight} - ${crop("bottom")} * ${assetHeight} - ${top})`;

  return /* groq */ `select(defined(${field}.asset) => {
    "url": ${field}.asset->url + "?w=${width}&auto=format" + select(
      ${isCropped} => "&rect=" + string(${left}) + "," + string(${top}) + "," + string(${cropWidth}) + "," + string(${cropHeight}),
      ""
    ),
    "placeholder": ${field}.asset->metadata.lqip,
    "width": select(${isCropped} => ${cropWidth}, ${assetWidth}),
    "height": select(${isCropped} => ${cropHeight}, ${assetHeight})
  }, null)`;
}
