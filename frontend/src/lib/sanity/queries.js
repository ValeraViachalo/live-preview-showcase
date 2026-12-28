// The whole demo page in one query. Image assets are projected to the shape
// the front-end needs (url + lqip placeholder + intrinsic dimensions).
export const DemoPageQuery = /* groq */ `
*[_type == "demoPage"][0]{
  title,
  subtitle,
  text,
  gallery[]{
    _key,
    name,
    caption,
    "image": select(
      defined(image.asset) => {
        "url": image.asset->url + "?w=1200&auto=format",
        "placeholder": image.asset->metadata.lqip,
        "width": image.asset->metadata.dimensions.width,
        "height": image.asset->metadata.dimensions.height
      },
      null
    )
  },
  footer{
    title,
    description,
    address,
    email,
    links[]{ _key, title, href }
  }
}
`;
