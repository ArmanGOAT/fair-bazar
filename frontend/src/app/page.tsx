import { getIndex, dataSource } from "@/lib/api";
import { PRODUCT_IDS } from "@/lib/products";
import { HomeView } from "@/views/HomeView";
import type { IndexRow, ProductId } from "@/lib/types";

export default async function HomePage() {
  const latest = await Promise.all(
    PRODUCT_IDS.map(async (id) => {
      const rows = await getIndex(id, 1);
      return { product: id, row: rows[rows.length - 1] };
    }),
  );
  // Товар без данных (нет ни в API, ни в снимке) пропускаем, а не роняем страницу
  const items = latest.filter((i): i is { product: ProductId; row: IndexRow } => i.row !== undefined);
  return <HomeView items={items} source={await dataSource()} />;
}

// Перечитываем данные из API раз в минуту (и подхватываем API, если при сборке он был выключен).
export const revalidate = 60;
