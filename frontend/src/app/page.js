import DemoPage from "@/components/DemoPage/DemoPage";
import { sanityFetch } from "@/lib/sanity/live";
import { DemoPageQuery } from "@/lib/sanity/DemoPageQuery";

export const revalidate = 60;

export default async function Page() {
  const data = await sanityFetch({ query: DemoPageQuery, tags: ["demoPage"] });
  return <DemoPage data={data} />;
}
