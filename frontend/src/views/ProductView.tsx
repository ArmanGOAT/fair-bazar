"use client";

import type { Card, IndexRow, ProductId } from "@/lib/types";
import { familyOverpay, PRODUCTS, statusOf } from "@/lib/products";
import { fmtDate, fmtMln, fmtShortDate, fmtSum, useLang } from "@/lib/i18n";
import { PriceChart } from "@/components/PriceChart";
import { PriceSplitBar } from "@/components/PriceSplitBar";
import { Actions } from "@/components/Actions";
import { STATUS_STYLE, StatusBadge } from "@/components/Status";
import { Check, Cross, Info, ProductIcon, Sparkle } from "@/components/Icons";
import { SourceBadge } from "@/components/SourceBadge";

function Panel({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-surface p-5 sm:p-6 ${className}`}>
      {title && <h2 className="text-lg font-semibold mb-4">{title}</h2>}
      {children}
    </section>
  );
}

export function ProductView({ product, rows, card, source }: { product: ProductId; rows: IndexRow[]; card: Card | null; source: string }) {
  const { lang, t } = useLang();
  const row = rows[rows.length - 1];
  const status = statusOf(row);
  const s = STATUS_STYLE[status];
  const p = PRODUCTS[product];
  const name = lang === "ru" ? p.shortRu : p.shortUz;
  const verdict = { red: t.verdictRed, yellow: t.verdictYellow, green: t.verdictGreen }[status](name);
  const [lo, hi] = familyOverpay(row, product);
  // Карточка без ИИ-агента: API собирает её из данных (src/api/main.py, _auto_card). Узбекского текста API
  // пока не отдаёт — для таких карточек собираем его здесь из тех же чисел.
  const autoCard = !!card && card.explanation_ru.includes("автоматический расчёт");
  const extraPct = Math.round(row.art_index * 100);
  const explanation = !card ? "" : lang === "ru" || !autoCard ? (lang === "ru" ? card.explanation_ru : card.explanation_uz)
    : extraPct > 0
      ? `Narx tonnasi ${fmtMln(row.price, t, 2)} so‘m, me’yor — ${fmtMln(row.high, t, 2)} gacha. Narxning har 100 so‘midan ${extraPct} so‘mi jahon narxi, kurs va mavsum bilan izohlanmaydi. Bu avtomatik hisob; yangiliklarni sun’iy intellekt agenti tekshiradi.`
      : `Narx tonnasi ${fmtMln(row.price, t, 2)} so‘m — me’yor doirasida (${fmtMln(row.high, t, 2)} gacha). Bu avtomatik hisob; yangiliklarni sun’iy intellekt agenti tekshiradi.`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      {/* Вердикт: что случилось */}
      <section className={`rounded-xl border border-line border-l-[6px] ${s.left} bg-surface p-5 sm:p-7`}>
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          <span className="inline-flex items-center gap-2">
            <ProductIcon name={p.icon} className="w-4 h-4 text-navy" />
            {lang === "ru" ? p.ru : p.uz}
          </span>
          <span>·</span>
          <span>{t.heroWeek} {fmtDate(row.week, lang)}</span>
          <SourceBadge source={source} />
        </div>
        <div className="mt-4">
          <StatusBadge status={status} />
          <h1 className={`mt-2 text-3xl sm:text-4xl font-bold tracking-tight ${s.text}`}>{verdict}</h1>
          <p className="mt-2 text-lg text-ink num">
            {t.nowPrice} <b>{fmtMln(row.price, t)}</b> {t.perTon} · {t.normUpTo} <b>{fmtMln(row.high, t)}</b>
          </p>
        </div>
        <div className="mt-6 max-w-2xl">
          <div className="text-sm font-medium text-muted mb-2">{t.priceSplit}</div>
          <PriceSplitBar index={row.art_index} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6 min-w-0">
          <Panel title={t.chartTitle}>
            <PriceChart rows={rows} />
          </Panel>

          {/* Почему */}
          {card && (
            <Panel>
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-navy-soft text-navy grid place-items-center">
                  <Sparkle className="w-4.5 h-4.5" />
                </span>
                <h2 className="text-lg font-semibold">{t.why}</h2>
              </div>
              <p className="mt-4 text-[17px] leading-relaxed">{explanation}</p>

              <h3 className="mt-6 text-sm font-semibold text-muted uppercase tracking-wide">{t.checked}</h3>
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {card.causes.map((c) => (
                  <li key={c.cause_ru} className="flex items-center gap-3 py-2.5 text-[15px]">
                    <span className={`w-6 h-6 rounded-full grid place-items-center shrink-0 ${c.explains ? "bg-ok-soft text-ok" : "bg-page text-muted"}`}>
                      {c.explains ? <Check className="w-3.5 h-3.5" /> : <Cross className="w-3.5 h-3.5" />}
                    </span>
                    <span className="flex-1">{lang === "ru" ? c.cause_ru : c.cause_uz}</span>
                    <span className="num font-medium text-ink">{c.change}</span>
                    <span className={`hidden sm:inline text-xs w-24 text-right ${c.explains ? "text-ok" : "text-muted"}`}>
                      {c.explains ? t.explains : t.notExplains}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 flex gap-2 text-xs text-muted">
                <Info className="w-4 h-4 shrink-0" /> {autoCard ? t.whyAuto : t.whyAi}
              </p>
            </Panel>
          )}
        </div>

        <aside className="space-y-6">
          {/* Что мне делать */}
          <Panel>
            <div className="text-sm text-muted">{t.family}</div>
            {hi > 0 ? (
              <>
                <div className={`mt-1 text-3xl font-bold num ${s.text}`}>
                  {fmtSum(lo, lang)}–{fmtSum(hi, lang)} <span className="text-lg font-semibold">{t.sum}</span>
                </div>
                <div className="mt-1 text-sm text-muted">{t.familyNote}</div>
              </>
            ) : (
              <div className="mt-1 text-2xl font-bold text-ok">{t.familyNone}</div>
            )}
          </Panel>

          <Panel title={t.whatToDo}>
            <Actions product={product} row={row} />
          </Panel>

          <Panel title={t.history}>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted">
                  <th className="font-medium pb-2">{t.week}</th>
                  <th className="font-medium pb-2 text-right">{t.price}</th>
                  <th className="font-medium pb-2 text-right">{t.norm}</th>
                  <th className="pb-2"><span className="sr-only">{t.status}</span></th>
                </tr>
              </thead>
              <tbody className="num">
                {rows.slice(-8).reverse().map((r) => {
                  const st = statusOf(r);
                  return (
                    <tr key={r.week} className="border-t border-line">
                      <td className="py-2">{fmtShortDate(r.week)}</td>
                      <td className="py-2 text-right">{(r.price / 1e6).toFixed(2).replace(".", ",")}</td>
                      <td className="py-2 text-right text-muted">{(r.high / 1e6).toFixed(2).replace(".", ",")}</td>
                      <td className="py-2 pl-3 text-right">
                        <span className={`inline-block w-2.5 h-2.5 rounded-full ${STATUS_STYLE[st].dot}`} title={st} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="mt-2 text-xs text-muted">{t.mln} {t.sum}/т</div>
          </Panel>
        </aside>
      </div>

      <p className="flex gap-2 text-sm text-muted">
        <Info className="w-5 h-5 shrink-0 text-navy" /> {t.disclaimer}
      </p>
    </div>
  );
}
