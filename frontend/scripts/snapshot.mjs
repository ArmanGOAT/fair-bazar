// Снимок реальных данных для сайта: забирает ответы запущенного API и кладёт их в src/data/snapshot.json.
// Снимок лежит в git, поэтому любой, кто склонировал репозиторий, видит реальные цифры без Python и API.
//
//   1) python -m scripts.run_weekly            (из корня проекта — свежие таблицы)
//   2) python -m uvicorn src.api.main:app --port 8000
//   3) cd frontend && npm run snapshot
import { mkdirSync, writeFileSync } from "node:fs";

const API = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
const WEEKS = 104; // два года истории для графика

async function get(path) {
  const res = await fetch(API + path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

const PRODUCTS = Object.keys(await get("/products")); // все товары, которые знает API

const snapshot = { generated_at: new Date().toLocaleDateString("sv-SE") /* местная дата YYYY-MM-DD */, index: {}, index_model: {}, cards: {}, sellers: {} };

for (const product of PRODUCTS) {
  const rows = await get(`/index/${product}?weeks=${WEEKS}`);
  snapshot.index[product] = rows;
  // Чувствительный коридор (ML пошагово) для кабинета регулятора: весь ряд с 2024 года. Нет модели — пусто.
  snapshot.index_model[product] = await get(`/index/${product}?weeks=${WEEKS * 2}&method=model`).catch(() => []);
  if (!rows.length) { console.log(`${product}: нет данных`); continue; }
  const week = rows.at(-1).week;
  snapshot.cards[product] = await get(`/cards/${product}/${week}`).catch(() => null);
  snapshot.sellers[product] = await get(`/sellers/${product}`).catch(() => ({ shares: [], flags: [] }));
  console.log(`${product}: ${rows.length} недель, последняя ${week}`);
}

mkdirSync(new URL("../src/data/", import.meta.url), { recursive: true });
writeFileSync(new URL("../src/data/snapshot.json", import.meta.url), JSON.stringify(snapshot, null, 1) + "\n");
console.log(`Готово: src/data/snapshot.json (${snapshot.generated_at})`);
