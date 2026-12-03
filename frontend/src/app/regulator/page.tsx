import { getBreakdown, getCard, getIndex, getSellers } from "@/lib/api";
import { PRODUCT_IDS } from "@/lib/products";
import type { ProductId } from "@/lib/types";
import { RegulatorView } from "@/views/RegulatorView";

// Кабинет регулятора. Для списка товаров — последние недели обоих коридоров по всем товарам;
// полная история, продавцы и карточка ИИ — только для выбранного товара (?product=).
export default async function RegulatorPage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const { product: wanted } = await searchParams;
  const list = (
    await Promise.all(
      PRODUCT_IDS.map(async (product) => {
        const [pub, model] = await Promise.all([getIndex(product, 2), getIndex(product, 2, "model")]);
        const row = pub.at(-1);
        return row ? { product, row, model: model.at(-1) ?? null } : null; // товар без данных пропускаем
      }),
    )
  ).filter((d) => d !== null);

  const product: ProductId | undefined =
    list.find((d) => d.product === wanted)?.product ?? list.find((d) => d.product === "propane")?.product ?? list[0]?.product;
  if (!product) return <RegulatorView list={[]} detail={null} />;

  const [rows, modelRows, sellers] = await Promise.all([
    getIndex(product, 2000),
    getIndex(product, 2000, "model"),
    getSellers(product),
  ]);
  const latest = rows[rows.length - 1].week;
  // «Из чего сложилась цена» и «Откуда взялись цифры» — как на странице товара (только с живым API)
  const [card, breakdown] = await Promise.all([getCard(product, latest), getBreakdown(product, latest)]);
  return <RegulatorView list={list} detail={{ product, rows, modelRows, sellers, card, breakdown }} />;
}

// Перечитываем данные из API раз в минуту (и подхватываем API, если при сборке он был выключен).
export const revalidate = 60;
