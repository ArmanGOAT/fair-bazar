// Единая точка доступа к данным. Сейчас — демо-данные из mock.ts.
// Когда команда поднимет FastAPI, задайте NEXT_PUBLIC_API_URL (например http://127.0.0.1:8000)
// в frontend/.env.local — и сайт возьмёт реальные цифры с тех же эндпоинтов.
import { MOCK_ASK, MOCK_CARDS, MOCK_INDEX, MOCK_SELLERS, MOCK_TIMELINE } from "./mock";
import type { AskResponse, Card, IndexRow, ProductId, SellersResponse, Timeline } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error(`API ${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

export const isDemo = !API_URL;

export async function getIndex(product: ProductId, weeks = 70): Promise<IndexRow[]> {
  if (!API_URL) return MOCK_INDEX[product].slice(-weeks);
  return get<IndexRow[]>(`/index/${product}?weeks=${weeks}`);
}

export async function getCard(product: ProductId, week: string): Promise<Card | null> {
  if (!API_URL) return MOCK_CARDS[product];
  try {
    return await get<Card>(`/cards/${product}/${week}`);
  } catch {
    return null; // карточки может не быть: LLM запускают только при тревоге
  }
}

export async function getSellers(product: ProductId): Promise<SellersResponse> {
  if (!API_URL) return MOCK_SELLERS[product];
  return get<SellersResponse>(`/sellers/${product}`);
}

export async function getTimeline(product: ProductId, start = "2025-09-01", end = "2026-02-15"): Promise<Timeline | null> {
  if (!API_URL) return product === "propane" ? MOCK_TIMELINE : null;
  try {
    return await get<Timeline>(`/timeline/${product}?start=${start}&end=${end}`);
  } catch {
    return null; // без «машины времени» сайт работает как обычно
  }
}

/** Вызывается из браузера (клиентский компонент). Бросает Error при сбое. */
export async function askAI(product: ProductId, question: string): Promise<AskResponse> {
  if (!API_URL) return MOCK_ASK;
  const res = await fetch(`${API_URL}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ product, question }),
  });
  if (!res.ok) throw new Error(`API /ask: ${res.status}`);
  return (await res.json()) as AskResponse;
}
