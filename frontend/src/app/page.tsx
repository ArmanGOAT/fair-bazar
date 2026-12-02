import { getIndex, getTimeline, isDemo } from "@/lib/api";
import { PRODUCT_IDS } from "@/lib/products";
import { HomeView } from "@/views/HomeView";

export default async function HomePage() {
  const latest = await Promise.all(
    PRODUCT_IDS.map(async (id) => {
      const rows = await getIndex(id, 1);
      return { product: id, row: rows[rows.length - 1] };
    }),
  );
  const timeline = await getTimeline("propane");
  return <HomeView items={latest} demo={isDemo} timeline={timeline} />;
}
