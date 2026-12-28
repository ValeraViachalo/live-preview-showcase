import { createDataAttribute } from "next-sanity";

// Click-to-edit for things that are not text. A text carries its own pointer
// to its field (stega); an image has nowhere to hide one, so the query names
// the field and the component puts it on the element as `data-sanity`.
//
// In a query:
//   "imageEdit": ${editProjection("cover")}
// Inside an array's projection (`^` is the document):
//   "imageEdit": ${editItemProjection("gallery", "image")}
// In the component:
//   <span {...editAttribute(item.imageEdit)}>…</span>
//
// Only in the live preview: for visitors `$preview` is false, the value is
// null and no attribute is rendered.

/** A field of the document itself. */
export const editProjection = (field) => /* groq */ `select($preview => {
    "id": _id,
    "type": _type,
    "path": "${field}"
  })`;

/** The field `field` of the current item of the array at `arrayPath`. */
export const editItemProjection = (arrayPath, field) => /* groq */ `select($preview => {
    "id": ^._id,
    "type": ^._type,
    "path": "${arrayPath}[_key==\\"" + _key + "\\"].${field}"
  })`;

/** Props for the element: `{ "data-sanity": … }`, or nothing outside the preview. */
export function editAttribute(edit) {
  if (!edit?.id) return {};
  return { "data-sanity": createDataAttribute(edit).toString() };
}
