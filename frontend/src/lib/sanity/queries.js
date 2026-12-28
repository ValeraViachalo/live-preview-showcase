import { editItemProjection, editProjection } from "./editProjection";
import { imageProjection } from "./imageProjection";

// The home page: the `demoPage` singleton plus the cards of all notes.
export const demoPageQuery = /* groq */ `
*[_type == "demoPage"][0]{
  title,
  subtitle,
  text,
  gallery[]{
    _key,
    name,
    caption,
    "image": ${imageProjection("image")},
    "imageEdit": ${editItemProjection("gallery", "image")}
  },
  "notesTitle": coalesce(notesTitle, "Notes"),
  "notes": *[_type == "note" && defined(slug.current)] | order(_createdAt asc){
    _id,
    title,
    summary,
    "slug": slug.current,
    "cover": ${imageProjection("cover")}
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

export const noteQuery = /* groq */ `
*[_type == "note" && slug.current == $slug][0]{
  title,
  summary,
  text,
  "cover": ${imageProjection("cover", { width: 2000 })},
  "coverEdit": ${editProjection("cover")}
}
`;

export const noteSlugsQuery = /* groq */ `
*[_type == "note" && defined(slug.current)]{ "slug": slug.current }
`;
