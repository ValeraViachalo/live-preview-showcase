// Which strings of a preview response get a click-to-edit pointer (stega).
//
// Stega appends invisible characters to a string. Shown as text that is
// harmless, and it is what makes the text clickable in the Presentation tool.
// A string the code *reads* — an address, a switch, a colour — must stay
// exactly what the editor typed, so those are left alone here, once, instead
// of being cleaned in every component.
//
// Sanity's own rule (`filterDefault`) judges by the name of the field in the
// SCHEMA: it skips URLs, dates, slugs, `email`, `href`… This one adds the name
// the QUERY gives the value, so a field called `whatever` projected as `url`
// is covered too. A new switch: name it `id` / `key`, or add its name here.
const NOT_TEXT = new Set([
  "url",
  "href",
  "slug",
  "email",
  "placeholder",
  "id",
  "key",
]);

export function stegaFilter(props) {
  const last = props.resultPath.at(-1);
  if (typeof last === "string" && NOT_TEXT.has(last)) return false;

  return props.filterDefault(props);
}
