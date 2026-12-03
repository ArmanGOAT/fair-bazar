// ДЕМО-МАКЕТЫ. Цены выдуманы, это не данные биржи uzex.uz.
// Ряды детерминированы (один и тот же график при каждом открытии), чтобы показать,
// как сервис реагирует на рост цены: спокойный товар, плавный рост, резкий скачок, сезонный пик.
import type { IndexRow, ProductId } from "./types";

// shock(x, noise) — доля переплаты к справедливой цене, x от 0 (старт) до 1 (последняя неделя).
type Shape = (x: number, noise: number) => number;

const SHAPES: Partial<Record<ProductId, { mid: number; shock: Shape }>> = {
  // Рис: спокойно, затем резкий рост за последние ~30 недель (красная зона в конце)
  demo_rice: { mid: 6_800_000, shock: (x, n) => 0.01 + (x > 0.7 ? 0.34 * ((x - 0.7) / 0.3) ** 1.4 : 0) + n },
  // Масло: устойчивое завышение, которое растёт почти весь год
  demo_oil: { mid: 12_500_000, shock: (x, n) => 0.02 + 0.2 * Math.max(0, (x - 0.35) / 0.65) + n },
  // Говядина: лёгкий дрейф вверх, пока жёлтая зона
  demo_meat: { mid: 25_000_000, shock: (x, n) => 0.02 + 0.07 * x + n },
  // Молоко: всё в норме, для сравнения с хорошим товаром
  demo_milk: { mid: 9_000_000, shock: (_x, n) => 0.012 + n },
  // Картофель: сезонный пик и возврат к норме
  demo_potato: { mid: 4_200_000, shock: (x, n) => 0.02 + 0.22 * Math.exp(-((x - 0.75) ** 2) / 0.01) + n },
  // Яйца: колебания на границе жёлтой зоны
  demo_eggs: { mid: 3_000_000, shock: (x, n) => 0.035 + 0.03 * Math.sin(x * Math.PI * 6) + n },
};

// Детерминированный генератор (mulberry32): график одинаков при каждой перезагрузке.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Демо-ряд из `weeks` недель, заканчивающийся неделей `endWeek` (ISO-дата понедельника). */
export function getDemoRows(product: ProductId, weeks: number, endWeek: string): IndexRow[] {
  const shape = SHAPES[product];
  if (!shape) return [];
  const rand = rng([...product].reduce((s, c) => s * 31 + c.charCodeAt(0), 7));
  const end = Date.parse(endWeek);
  const rows: IndexRow[] = [];
  for (let i = 0; i < weeks; i++) {
    const x = weeks > 1 ? i / (weeks - 1) : 1;
    const noise = (rand() - 0.5) * 0.012;
    const shock = Math.max(-0.02, shape.shock(x, noise));
    const mid = shape.mid * (1 + 0.08 * x); // медленный общий рост «справедливой» цены
    const price = Math.round(mid * (1 + shock));
    const artIndex = Math.max(0, (price - mid) / price);
    rows.push({
      week: isoDay(end - (weeks - 1 - i) * 7 * 864e5),
      product,
      price,
      parity: Math.round(mid * 0.97),
      low: Math.round(mid * 0.95),
      mid: Math.round(mid),
      high: Math.round(mid * 1.05),
      art_index: Math.round(artIndex * 10000) / 10000,
      anomaly_pctl: Math.round((0.2 + 0.6 * x) * 100) / 100,
      prob_exit: Math.round(Math.min(0.9, artIndex * 3) * 100) / 100,
      alert_regulator: "",
      alert_public: "",
    });
  }
  return rows;
}
