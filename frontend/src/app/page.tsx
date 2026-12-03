import { getIndex, dataSource } from "@/lib/api";
import { ALL_IDS } from "@/lib/products";
import { HomeView } from "@/views/HomeView";

export default async function HomePage() {
  // Полные ряды (до 2 лет) отдаём клиенту: фильтр по дате выбирает неделю без нового запроса
  const series = await Promise.all(
    ALL_IDS.map(async (id) => ({ product: id, rows: await getIndex(id, 104) })),
  );
  // Товар без данных (нет ни в API, ни в снимке) пропускаем, а не роняем страницу
  return <HomeView series={series.filter((s) => s.rows.length > 0)} source={await dataSource()} />;
}

// Перечитываем данные из API раз в минуту (и подхватываем API, если при сборке он был выключен).
export const revalidate = 60;
