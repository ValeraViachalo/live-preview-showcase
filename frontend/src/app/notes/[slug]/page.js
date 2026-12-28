import { cache } from "react";
import { notFound } from "next/navigation";
import { stegaClean } from "next-sanity";

import NotePage from "@/components/NotePage/NotePage";
import { client } from "@/lib/sanity/client";
import { noteQuery, noteSlugsQuery } from "@/lib/sanity/queries";
import { sanityFetch } from "@/lib/sanity/sanityFetch";

export const revalidate = 60;

// generateMetadata and the page share ONE fetch per request
const getNote = cache((slug) =>
  sanityFetch({ query: noteQuery, params: { slug }, tags: ["note"] }),
);

// Runs at build time, outside a request, where draft mode is not available —
// hence the plain client. Notes added later are rendered on their first visit.
export async function generateStaticParams() {
  return client.fetch(noteSlugsQuery);
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  // <head> is read by machines: no click-to-edit characters in it
  const note = stegaClean(await getNote(slug));
  if (!note) return {};
  return { title: note.title, description: note.summary };
}

export default async function Page({ params }) {
  const { slug } = await params;
  const data = await getNote(slug);
  if (!data) notFound();
  return <NotePage data={data} />;
}
