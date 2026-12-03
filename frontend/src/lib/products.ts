import type { IndexRow, ProductId } from "./types";

// Порядок = порядок на сайте. Мука в конце: на бирже её не торгуют с 08.2025.
// Настоящие товары биржи (данные из API или снимка).
export const PRODUCT_IDS: ProductId[] = ["propane", "ai92", "wheat", "sugar", "flour", "urea", "nitrate", "ammophos", "potash", "copper", "barley", "amsulfate", "superphosphate", "fueloil", "kerosene", "crude"];
// Демо-макеты: выдуманные ряды, чтобы показать, как работает сервис. Помечаются на всех экранах.
export const DEMO_IDS: ProductId[] = ["demo_rice", "demo_oil", "demo_meat", "demo_milk", "demo_potato", "demo_eggs"];
export const ALL_IDS: ProductId[] = [...PRODUCT_IDS, ...DEMO_IDS];

/** Категории товаров: на главной товары сгруппированы по ним (порядок разделов — как здесь). */
export const CATEGORIES = ["fuel", "food", "agro", "industry"] as const;
export type Category = (typeof CATEGORIES)[number];

export const isDemo = (id: ProductId) => id.startsWith("demo_");

export const PRODUCTS: Record<
  ProductId,
  { category: Category; ru: string; uz: string; shortRu: string; shortUz: string; icon: string; familyTonsPerMonth: number }
> = {
  // familyTonsPerMonth — сколько товара в месяц «доходит» до средней семьи [ОЦЕНКА для демо]
  propane: { category: "fuel", ru: "Газ (пропан)", uz: "Gaz (propan)", shortRu: "Газ", shortUz: "Gaz", icon: "flame", familyTonsPerMonth: 0.04 },
  ai92: { category: "fuel", ru: "Бензин АИ-92", uz: "AI-92 benzini", shortRu: "Бензин", shortUz: "Benzin", icon: "fuel", familyTonsPerMonth: 0.045 },
  wheat: { category: "food", ru: "Пшеница 3 класса", uz: "3-sinf buğdoy", shortRu: "Пшеница", shortUz: "Buğdoy", icon: "wheat", familyTonsPerMonth: 0.02 },
  sugar: { category: "food", ru: "Сахар-песок", uz: "Şakar", shortRu: "Сахар", shortUz: "Şakar", icon: "sugar", familyTonsPerMonth: 0.006 },
  flour: { category: "food", ru: "Мука 1 сорт", uz: "1-nav un", shortRu: "Мука", shortUz: "Un", icon: "bag", familyTonsPerMonth: 0.015 },
  urea: { category: "agro", ru: "Карбамид", uz: "Karbamid", shortRu: "Карбамид", shortUz: "Karbamid", icon: "fertilizer", familyTonsPerMonth: 0.002 },
  nitrate: { category: "agro", ru: "Аммиачная селитра", uz: "Ammiakli selitra", shortRu: "Селитра", shortUz: "Selitra", icon: "fertilizer", familyTonsPerMonth: 0.002 },
  ammophos: { category: "agro", ru: "Аммофос", uz: "Ammofos", shortRu: "Аммофос", shortUz: "Ammofos", icon: "fertilizer", familyTonsPerMonth: 0.001 },
  potash: { category: "agro", ru: "Калий хлористый", uz: "Kaliy xlorid", shortRu: "Калий", shortUz: "Kaliy", icon: "fertilizer", familyTonsPerMonth: 0.001 },
  copper: { category: "industry", ru: "Медь катодная", uz: "Katod mis", shortRu: "Медь", shortUz: "Mis", icon: "metal", familyTonsPerMonth: 0.0002 },
  barley: { category: "food", ru: "Ячмень", uz: "Arpa", shortRu: "Ячмень", shortUz: "Arpa", icon: "wheat", familyTonsPerMonth: 0.005 },
  amsulfate: { category: "agro", ru: "Сульфат аммония", uz: "Ammoniy sulfat", shortRu: "Сульфат аммония", shortUz: "Ammoniy sulfat", icon: "fertilizer", familyTonsPerMonth: 0.001 },
  superphosphate: { category: "agro", ru: "Суперфосфат", uz: "Superfosfat", shortRu: "Суперфосфат", shortUz: "Superfosfat", icon: "fertilizer", familyTonsPerMonth: 0.001 },
  fueloil: { category: "fuel", ru: "Топочный мазут", uz: "Yoqilği mazuti", shortRu: "Мазут", shortUz: "Mazut", icon: "barrel", familyTonsPerMonth: 0.001 },
  kerosene: { category: "fuel", ru: "Керосин технический", uz: "Texnik kerosin", shortRu: "Керосин", shortUz: "Kerosin", icon: "fuel", familyTonsPerMonth: 0.001 },
  crude: { category: "fuel", ru: "Нефть сырая", uz: "Xom neft", shortRu: "Нефть", shortUz: "Neft", icon: "barrel", familyTonsPerMonth: 0.002 },
  demo_rice: { category: "food", ru: "Рис (демо)", uz: "Guruç (demo)", shortRu: "Рис", shortUz: "Guruç", icon: "rice", familyTonsPerMonth: 0.03 },
  demo_oil: { category: "food", ru: "Масло подсолнечное (демо)", uz: "Kungaboqar moyi (demo)", shortRu: "Масло", shortUz: "Moy", icon: "oil", familyTonsPerMonth: 0.02 },
  demo_meat: { category: "food", ru: "Говядина (демо)", uz: "Mol göşti (demo)", shortRu: "Говядина", shortUz: "Göşt", icon: "meat", familyTonsPerMonth: 0.02 },
  demo_milk: { category: "food", ru: "Молоко (демо)", uz: "Sut (demo)", shortRu: "Молоко", shortUz: "Sut", icon: "milk", familyTonsPerMonth: 0.05 },
  demo_potato: { category: "food", ru: "Картофель (демо)", uz: "Kartoşka (demo)", shortRu: "Картофель", shortUz: "Kartoşka", icon: "potato", familyTonsPerMonth: 0.03 },
  demo_eggs: { category: "food", ru: "Яйца куриные (демо)", uz: "Tuxum (demo)", shortRu: "Яйца", shortUz: "Tuxum", icon: "egg", familyTonsPerMonth: 0.02 },
};

export type Status = "green" | "yellow" | "red";

// Пороги совпадают с ALERT_THRESHOLDS в src/config.py: 5% — регулятор, 10% — публичный канал.
export function statusOf(row: IndexRow): Status {
  if (row.art_index >= 0.1) return "red";
  if (row.art_index >= 0.05) return "yellow";
  return "green";
}

/** Товар не торговался больше 4 недель (мука — с 08.2025): оценке цены верить нельзя, статус — «Нет торгов». */
export function isStale(row: IndexRow, latestWeek: string): boolean {
  return Date.parse(latestWeek) - Date.parse(row.week) > 4 * 7 * 864e5;
}

/** Переплата семьи за месяц, сум: [от, до]. */
export function familyOverpay(row: IndexRow, product: ProductId): [number, number] {
  const extraPerTon = Math.max(0, row.price - row.high);
  const base = extraPerTon * PRODUCTS[product].familyTonsPerMonth;
  const r = (x: number) => Math.round(x / 1000) * 1000;
  return [r(base * 0.75), r(base * 1.25)];
}
