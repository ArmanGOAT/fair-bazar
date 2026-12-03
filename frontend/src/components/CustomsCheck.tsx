"use client";

// «Проверка по таможне»: вторая, независимая от модели проверка цены.
// Сколько реально стоило ввезти тонну по таможенным декларациям (UN Comtrade), рядом с ценой биржи
// и верхом нормы сайта за тот же месяц. Данные — src/data/customs.json (make customs), работают и без API.
import customsJson from "@/data/customs.json";
import type { ProductId } from "@/lib/types";
import { PRODUCTS } from "@/lib/products";
import { fmtMln, useLang } from "@/lib/i18n";
import { Panel } from "./ui";

type Month = { month: string; import_t: number; cif_usd_t: number; landed: number; price: number | null; high: number | null };
type Customs = { vat: number; products: Partial<Record<ProductId, { hs: string; duty: number; months: Month[] }>> };
const customs = customsJson as unknown as Customs;

const MONTHS = {
  ru: ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"],
  uz: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"],
};
// Биржа выше ввоза до 20% — обычная доставка по стране и наценка; больше — нужен ответ.
const USUAL_GAP = 0.2;

export function CustomsCheck({ product }: { product: ProductId }) {
  const { lang, t } = useLang();
  const data = customs.products[product];
  // Последний месяц, где есть и таможня, и цена биржи. Нет такого (мука не торгуется) — блок не показываем.
  const m = data?.months.filter((x) => x.price && x.high).at(-1);
  if (!data || !m || !m.price || !m.high) return null;

  const [y, mm] = m.month.split("-").map(Number);
  const monthName = lang === "ru" ? `${MONTHS.ru[mm - 1]} ${y}` : `${y}-yil ${MONTHS.uz[mm - 1]}`;
  const name = lang === "ru" ? PRODUCTS[product].shortRu : PRODUCTS[product].shortUz;
  const gap = m.price / m.landed - 1;
  const normGap = m.high / m.landed - 1;
  const pct = (x: number) => String(Math.round(Math.abs(x) * 100));
  const verdict = gap < 0 ? t.customsBelow(pct(gap)) : gap <= USUAL_GAP ? t.customsOk(pct(gap)) : t.customsOver(pct(gap));
  const tone = gap > USUAL_GAP ? "bg-bad-soft text-bad" : "bg-warn-soft text-warn";

  const cells = [
    { label: t.customsPrice, value: m.price, green: false },
    { label: t.customsHigh, value: m.high, green: false },
    { label: t.customsLanded, value: m.landed, green: true },
  ];

  return (
    <Panel
      title={t.customsTitle}
      action={<span className="text-sm text-muted">{name} · {t.customsHs} {data.hs} · {monthName}</span>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {cells.map((c) => (
          <div key={c.label} className={`rounded-lg px-4 py-3 ${c.green ? "bg-ok-soft" : "bg-page"}`}>
            <div className={`text-sm ${c.green ? "text-ok" : "text-muted"}`}>{c.label}</div>
            <div className={`mt-1 text-2xl font-bold num ${c.green ? "text-ok" : ""}`}>{fmtMln(c.value, t, 2)}</div>
          </div>
        ))}
      </div>
      <p className={`mt-4 rounded-lg px-4 py-3 text-sm font-medium ${tone}`}>
        {verdict}
        {normGap > 0.1 && <> {t.customsNorm(pct(normGap))}</>}
      </p>
      <p className="mt-3 text-sm text-muted">{t.customsHow(pct(data.duty), pct(customs.vat))}</p>
      <p className="mt-1 text-xs text-muted num">
        {t.customsFoot((m.import_t / 1000).toFixed(0), m.cif_usd_t.toFixed(0))}
      </p>
    </Panel>
  );
}
