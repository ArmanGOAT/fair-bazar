import { getIndex, dataSource } from "@/lib/api";
import { PRODUCT_IDS } from "@/lib/products";
import { HomeView } from "@/views/HomeView";

export default async function HomePage() {
  const latest = await Promise.all(
    PRODUCT_IDS.map(async (id) => {
      const rows = await getIndex(id, 1);
      return { product: id, row: rows[rows.length - 1] };
    }),
  );
  return <HomeView items={latest} source={await dataSource()} />;
}

// Перечитываем данные из API раз в минуту (и подхватываем API, если при сборке он был выключен).
export const revalidate = 60;
