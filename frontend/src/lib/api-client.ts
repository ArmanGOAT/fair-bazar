// Запросы из браузера (в отличие от src/lib/api.ts, который работает на сервере и умеет падать на снимок).
import type { AskResponse, ProductId } from "./types";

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
