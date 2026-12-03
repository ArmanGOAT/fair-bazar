// Запросы из браузера (в отличие от src/lib/api.ts, который работает на сервере и умеет падать на снимок).
import type { AskResponse, Card, InvestigationStatus, ProductId } from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL;

/** POST /ask — «Спросить ИИ». Локальная модель отвечает до ~1 минуты, поэтому таймаут 90 с. */
export async function askAi(question: string, product: ProductId, lang: "ru" | "uz"): Promise<AskResponse> {
  const res = await fetch(`${API_URL}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, product, lang }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`API /ask: ${res.status}`);
  return res.json() as Promise<AskResponse>;
}

/** POST /investigate/{product}/{week} — запустить ИИ-агента на неделю (started | running | ready). */
export async function startInvestigation(product: ProductId, week: string): Promise<{ status: string }> {
  const res = await fetch(`${API_URL}/investigate/${product}/${week}`, { method: "POST", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`API /investigate: ${res.status}`);
  return res.json();
}

/** GET /investigate/{product}/{week} — none | running | ready | failed. */
export async function investigationStatus(product: ProductId, week: string): Promise<InvestigationStatus> {
  const res = await fetch(`${API_URL}/investigate/${product}/${week}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`API /investigate: ${res.status}`);
  return res.json() as Promise<InvestigationStatus>;
}

/** Перечитать карточку «почему» после готовности ИИ-разбора. */
export async function fetchCardClient(product: ProductId, week: string): Promise<Card> {
  const res = await fetch(`${API_URL}/cards/${product}/${week}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`API /cards: ${res.status}`);
  return res.json() as Promise<Card>;
}
