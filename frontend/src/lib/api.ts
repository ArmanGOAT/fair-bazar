// Единая точка доступа к данным. Сейчас — демо-данные из mock.ts.
// Когда команда поднимет FastAPI, задайте NEXT_PUBLIC_API_URL (например http://127.0.0.1:8000)
// в frontend/.env.local — и сайт возьмёт реальные цифры с тех же эндпоинтов.
import { MOCK_CARDS, MOCK_INDEX, MOCK_SELLERS } from "./mock";
import type { Card, IndexRow, ProductId, SellersResponse } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { next: { revalidate: 3600 } });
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
