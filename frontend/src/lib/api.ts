// Единая точка доступа к данным. Порядок:
// 1) NEXT_PUBLIC_API_URL задан и API отвечает — живые данные из FastAPI (src/api/main.py);
// 2) иначе — снимок реальных данных src/data/snapshot.json (лежит в git, обновляется `npm run snapshot`).
// Так сайт после `git clone` показывает те же реальные цифры, что и у команды, без Python и API.
import snapshotJson from "@/data/snapshot.json";
import type { Breakdown, Card, IndexRow, ProductId, SellersResponse } from "./types";
import { getDemoRows } from "./demo";
import { isDemo } from "./products";

type Snapshot = {
  generated_at: string;
  index: Partial<Record<ProductId, IndexRow[]>>; // новый товар может ещё не попасть в снимок
  index_model?: Partial<Record<ProductId, IndexRow[]>>; // чувствительный коридор (кабинет регулятора)
  cards: Partial<Record<ProductId, Card | null>>;
  sellers: Partial<Record<ProductId, SellersResponse>>;
};
const snapshot = snapshotJson as unknown as Snapshot;

const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { next: { revalidate: 300 } });
  if (!res.ok) throw new Error(`API ${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

async function apiAlive(): Promise<boolean> {
  if (!API_URL) return false;
  try {
    // Не кэшируем: если API упал, сразу переходим на снимок, а не ждём 5 минут.
    const res = await fetch(`${API_URL}/health`, { cache: "no-store", signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Откуда данные: "api" — живые, иначе дата снимка (YYYY-MM-DD). */
export async function dataSource(): Promise<"api" | string> {
  return (await apiAlive()) ? "api" : snapshot.generated_at;
}

// Последняя неделя реальных данных: от неё считаем демо-ряды, чтобы они заканчивались там же.
const lastRealWeek = snapshot.index.propane?.at(-1)?.week ?? "2026-11-23";

/** method: "public" — осторожный коридор (сайт, канал); "model" — чувствительный (ML, кабинет регулятора).
 *  У товара без ML-модели ряд "model" пустой. */
export async function getIndex(product: ProductId, weeks = 70, method: "public" | "model" = "public"): Promise<IndexRow[]> {
  // Демо-макеты не идут в API и не смешиваются с биржевыми данными
  if (isDemo(product)) return method === "model" ? [] : getDemoRows(product, 104, lastRealWeek).slice(-weeks);
  const saved = method === "model" ? snapshot.index_model?.[product] : snapshot.index[product];
  const fromSnapshot = (saved ?? []).slice(-weeks);
  if (!(await apiAlive())) return fromSnapshot;
  try {
    const rows = await get<IndexRow[]>(`/index/${product}?weeks=${weeks}${method === "model" ? "&method=model" : ""}`);
    // Пустой ответ бывает, если локальные таблицы API собраны до появления товара
    // (data/processed не в git — пересобрать: make weekly). Не падаем, берём снимок.
    return rows.length ? rows : fromSnapshot;
  } catch {
    return fromSnapshot;
  }
}

export async function getCard(product: ProductId, week: string): Promise<Card | null> {
  // У демо нет карточек ИИ-агента: объяснение для выдуманного товара было бы обманом
  if (isDemo(product)) return null;
  if (!(await apiAlive())) return snapshot.cards[product] ?? null;
  try {
    return await get<Card>(`/cards/${product}/${week}`);
  } catch {
    // У API нет данных за неделю — берём карточку из снимка, если она про ту же неделю
    const saved = snapshot.cards[product];
    return saved?.week === week ? saved : null;
  }
}

export async function getSellers(product: ProductId): Promise<SellersResponse> {
  if (isDemo(product)) return { shares: [], flags: [] };
  if (!(await apiAlive())) return snapshot.sellers[product] ?? { shares: [], flags: [] };
  try {
    return await get<SellersResponse>(`/sellers/${product}`);
  } catch {
    return { shares: [], flags: [] };
  }
}

/** «Из чего сложилась цена». Есть только у живого API; нет API или данных — null (блок скрывается). */
export async function getBreakdown(product: ProductId, week?: string): Promise<Breakdown | null> {
  if (!(await apiAlive())) return null;
  try {
    return await get<Breakdown>(`/breakdown/${product}${week ? `?week=${week}` : ""}`);
  } catch {
    return null;
  }
}
