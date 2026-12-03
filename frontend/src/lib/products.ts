import type { IndexRow, ProductId } from "./types";

// Порядок = порядок на сайте. Мука в конце: на бирже её не торгуют с 08.2025.
// Настоящие товары биржи (данные из API или снимка).
export const PRODUCT_IDS: ProductId[] = ["propane", "ai92", "wheat", "sugar", "flour"];
// Демо-макеты: выдуманные ряды, чтобы показать, как работает сервис. Помечаются на всех экранах.
export const DEMO_IDS: ProductId[] = ["demo_rice", "demo_oil", "demo_meat", "demo_milk", "demo_potato", "demo_eggs"];
export const ALL_IDS: ProductId[] = [...PRODUCT_IDS, ...DEMO_IDS];

export const isDemo = (id: ProductId) => id.startsWith("demo_");

export const PRODUCTS: Record<
  ProductId,
  { ru: string; uz: string; shortRu: string; shortUz: string; icon: string; familyTonsPerMonth: number }
> = {
  // familyTonsPerMonth — сколько товара в месяц «доходит» до средней семьи [ОЦЕНКА для демо]
  propane: { ru: "Газ (пропан)", uz: "Gaz (propan)", shortRu: "Газ", shortUz: "Gaz", icon: "flame", familyTonsPerMonth: 0.04 },
  ai92: { ru: "Бензин АИ-92", uz: "AI-92 benzini", shortRu: "Бензин", shortUz: "Benzin", icon: "fuel", familyTonsPerMonth: 0.045 },
  wheat: { ru: "Пшеница 3 класса", uz: "3-sinf bug‘doy", shortRu: "Пшеница", shortUz: "Bug‘doy", icon: "wheat", familyTonsPerMonth: 0.02 },
  sugar: { ru: "Сахар-песок", uz: "Shakar", shortRu: "Сахар", shortUz: "Shakar", icon: "sugar", familyTonsPerMonth: 0.006 },
  flour: { ru: "Мука 1 сорт", uz: "1-nav un", shortRu: "Мука", shortUz: "Un", icon: "bag", familyTonsPerMonth: 0.015 },
  demo_rice: { ru: "Рис (демо)", uz: "Guruch (demo)", shortRu: "Рис", shortUz: "Guruch", icon: "wheat", familyTonsPerMonth: 0.03 },
  demo_oil: { ru: "Масло подсолнечное (демо)", uz: "Kungaboqar moyi (demo)", shortRu: "Масло", shortUz: "Moy", icon: "bag", familyTonsPerMonth: 0.02 },
  demo_meat: { ru: "Говядина (демо)", uz: "Mol göşti (demo)", shortRu: "Говядина", shortUz: "Göşt", icon: "fuel", familyTonsPerMonth: 0.02 },
  demo_milk: { ru: "Молоко (демо)", uz: "Süt (demo)", shortRu: "Молоко", shortUz: "Süt", icon: "sugar", familyTonsPerMonth: 0.05 },
  demo_potato: { ru: "Картофель (демо)", uz: "Kartoşka (demo)", shortRu: "Картофель", shortUz: "Kartoşka", icon: "flame", familyTonsPerMonth: 0.03 },
  demo_eggs: { ru: "Яйца куриные (демо)", uz: "Tuxum (demo)", shortRu: "Яйца", shortUz: "Tuxum", icon: "bag", familyTonsPerMonth: 0.02 },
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
