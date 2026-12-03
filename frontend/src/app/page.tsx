import { getIndex, dataSource } from "@/lib/api";
import { ALL_IDS } from "@/lib/products";
import { HomeView } from "@/views/HomeView";

export default async function HomePage() {
  // Главной нужна только последняя неделя каждого товара; берём 8 — с запасом для товаров с паузами в торгах
  const series = await Promise.all(
    ALL_IDS.map(async (id) => ({ product: id, rows: await getIndex(id, 8) })),
  );
  // Товар без данных (нет ни в API, ни в снимке) пропускаем, а не роняем страницу
  return <HomeView series={series.filter((s) => s.rows.length > 0)} source={await dataSource()} />;
}

// Перечитываем данные из API раз в минуту (и подхватываем API, если при сборке он был выключен).
export const revalidate = 60;
