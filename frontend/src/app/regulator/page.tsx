import { getCard, getIndex, getSellers } from "@/lib/api";
import { PRODUCT_IDS } from "@/lib/products";
import { RegulatorView } from "@/views/RegulatorView";

export default async function RegulatorPage() {
  const data = await Promise.all(
    PRODUCT_IDS.map(async (product) => {
      const rows = await getIndex(product, 1);
      const row = rows[rows.length - 1];
      if (!row) return null; // товар без данных пропускаем
      return { product, row, sellers: await getSellers(product), card: await getCard(product, row.week) };
    }),
  );
  return <RegulatorView data={data.filter((d) => d !== null)} />;
}

// Перечитываем данные из API раз в минуту (и подхватываем API, если при сборке он был выключен).
export const revalidate = 60;
