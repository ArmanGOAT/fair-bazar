import type { IndexRow, ProductId } from "./types";

export const PRODUCT_IDS: ProductId[] = ["propane", "ai92", "flour"];

export const PRODUCTS: Record<
  ProductId,
  { ru: string; uz: string; shortRu: string; shortUz: string; icon: string; familyTonsPerMonth: number }
> = {
  // familyTonsPerMonth — сколько товара в месяц «доходит» до средней семьи [ОЦЕНКА для демо]
  propane: { ru: "Газ (пропан)", uz: "Gaz (propan)", shortRu: "Газ", shortUz: "Gaz", icon: "flame", familyTonsPerMonth: 0.04 },
  ai92: { ru: "Бензин АИ-92", uz: "AI-92 benzini", shortRu: "Бензин", shortUz: "Benzin", icon: "fuel", familyTonsPerMonth: 0.045 },
  flour: { ru: "Мука 1 сорт", uz: "1-nav un", shortRu: "Мука", shortUz: "Un", icon: "wheat", familyTonsPerMonth: 0.015 },
};

export type Status = "green" | "yellow" | "red";

// Пороги совпадают с ALERT_THRESHOLDS в src/config.py: 5% — регулятор, 10% — публичный канал.
export function statusOf(row: IndexRow): Status {
  if (row.art_index >= 0.1) return "red";
  if (row.art_index >= 0.05) return "yellow";
  return "green";
}

/** Переплата семьи за месяц, сум: [от, до]. */
export function familyOverpay(row: IndexRow, product: ProductId): [number, number] {
  const extraPerTon = Math.max(0, row.price - row.high);
  const base = extraPerTon * PRODUCTS[product].familyTonsPerMonth;
  const r = (x: number) => Math.round(x / 1000) * 1000;
  return [r(base * 0.75), r(base * 1.25)];
}
