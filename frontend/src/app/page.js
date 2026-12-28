import { stegaClean } from "next-sanity";

import DemoPage from "@/components/DemoPage/DemoPage";
import { demoPageQuery } from "@/lib/sanity/queries";
import { sanityFetch } from "@/lib/sanity/sanityFetch";

export const revalidate = 60;

export default async function Page() {
  const data = await sanityFetch({
    query: demoPageQuery,
    tags: ["demoPage", "note"],
  });

  // The note cards are links. Click-to-edit frames would take their clicks, so
  // the cards go out without pointers: in the preview a card opens its page,
  // the Studio follows to that note, and the note is edited there.
  return <DemoPage data={data && { ...data, notes: stegaClean(data.notes) }} />;
}
