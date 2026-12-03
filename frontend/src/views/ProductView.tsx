"use client";

import { useState } from "react";
import type { Breakdown, Card, IndexRow, ProductId } from "@/lib/types";
import { familyOverpay, isDemo, PRODUCTS, statusOf } from "@/lib/products";
import { fmtDate, fmtMln, fmtShortDate, fmtSum, useLang } from "@/lib/i18n";
import { PriceChart } from "@/components/PriceChart";
import { PriceBreakdown } from "@/components/PriceBreakdown";
import { PriceSources } from "@/components/PriceSources";
import { CustomsCheck } from "@/components/CustomsCheck";
import { PriceSplitBar } from "@/components/PriceSplitBar";
import { Actions } from "@/components/Actions";
import { STALE_STYLE, STATUS_STYLE, StaleBadge, StatusBadge } from "@/components/Status";
import { Check, Cross, Info, ProductIcon, Sparkle } from "@/components/Icons";
import { SourceBadge } from "@/components/SourceBadge";
import { AgentInvestigate } from "@/components/AgentInvestigate";
import { AskPanel } from "@/components/AskPanel";
import { aiText } from "@/lib/uzbek";
import { Panel } from "@/components/ui";


export function ProductView({ product, rows, card: initialCard, source, breakdown }: { product: ProductId; rows: IndexRow[]; card: Card | null; source: string; breakdown: Breakdown | null }) {
  const { lang, t } = useLang();
  const [card, setCard] = useState<Card | null>(initialCard); // после ИИ-разбора автоматическая карточка заменяется
  const [selectedWeek, setSelectedWeek] = useState<string | null>(null);
  const row = rows[rows.length - 1];
  const status = statusOf(row);
  const s = STATUS_STYLE[status];
  const p = PRODUCTS[product];
  const demo = isDemo(product);
  const name = lang === "ru" ? p.shortRu : p.shortUz;
  // Блок с инфой показывает выбранную на графике неделю; по умолчанию — последнюю
  const shown = rows.find((r) => r.week === selectedWeek) ?? row;
  const isLatest = shown === row;
  const shownStatus = statusOf(shown);
  const shownIdx = rows.indexOf(shown);
  const prevRow = shownIdx > 0 ? rows[shownIdx - 1] : null;
  const trend = prevRow ? (shown.price - prevRow.price) / prevRow.price : null;
  const [lo, hi] = familyOverpay(row, product);
  // Торгов не было больше 5 недель (мука — с 08.2025): серый статус «Нет торгов», оценку цены не даём
  const stale = Date.now() - Date.parse(row.week) > 35 * 864e5;
  const staleNow = stale && isLatest;
  // Цена чуть выше верха нормы, но необъяснённая часть меньше 5%: не «честная цена», а «в пределах допуска»
  const aboveNorm = shownStatus === "green" && shown.price > shown.high;
  const vs = staleNow ? STALE_STYLE : STATUS_STYLE[shownStatus];
  const verdict = staleNow ? t.verdictStale(name)
    : aboveNorm ? t.verdictTolerance(name)
    : { red: t.verdictRed, yellow: t.verdictYellow, green: t.verdictGreen }[shownStatus](name);
  // Карточка без ИИ-агента: API собирает её из данных (src/api/main.py, _auto_card). Узбекского текста API
  // пока не отдаёт — для таких карточек собираем его здесь из тех же чисел.
  const autoCard = !!card && card.explanation_ru.includes("автоматический расчёт");
  const extraPct = Math.round(row.art_index * 100);
  const explanation = !card ? "" : lang === "ru" || !autoCard ? (lang === "ru" ? card.explanation_ru : card.explanation_uz)
    : extraPct > 0
      ? `Narx tonnasi ${fmtMln(row.price, t, 2)} söm, me’yor — ${fmtMln(row.high, t, 2)} gaça. Narxning har 100 sömidan ${extraPct} sömi jahon narxi, kurs va mavsum bilan izohlanmaydi. Bu avtomatik hisob; yangiliklarni sun’iy intellekt agenti tekşiradi.`
      : `Narx tonnasi ${fmtMln(row.price, t, 2)} söm — me’yor doirasida (${fmtMln(row.high, t, 2)} gaça). Bu avtomatik hisob; yangiliklarni sun’iy intellekt agenti tekşiradi.`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      {demo && (
        <p className="flex gap-2 rounded-lg border border-dashed border-muted bg-surface px-4 py-3 text-sm text-muted">
          <Info className="h-4 w-4 shrink-0 translate-y-0.5" /> {t.demoBanner}
        </p>
      )}

      {/* Вердикт: что случилось */}
      <section className={`rounded-xl border border-line border-l-[6px] ${vs.left} bg-surface p-5 sm:p-7`}>
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          <span className="inline-flex items-center gap-2">
            <ProductIcon name={p.icon} className="w-4 h-4 text-navy" />
            {lang === "ru" ? p.ru : p.uz}
          </span>
          <span>·</span>
          <span>{t.heroWeek} {fmtDate(shown.week, lang)}</span>
          <SourceBadge source={source} />
        </div>
        <div className="mt-4">
          {staleNow ? <StaleBadge /> : <StatusBadge status={shownStatus} />}
          <h1 className={`mt-2 text-3xl sm:text-4xl font-bold tracking-tight ${vs.text}`}>{verdict}</h1>
          <p className="mt-2 text-lg text-ink num">
            {isLatest && !staleNow ? t.nowPrice : t.price} <b>{fmtMln(shown.price, t)}</b> {t.perTon} · {t.normUpTo} <b>{fmtMln(shown.high, t)}</b>
          </p>
          {aboveNorm && !staleNow && (
            <p className="mt-1 text-sm text-muted num">{t.aboveNormBy((shown.art_index * 100).toFixed(1).replace(".", ","))}</p>
          )}
          {trend !== null && !staleNow && (
            <p className="mt-1 text-sm text-muted num">
              {t.trendVsPrev}:{" "}
              <b className={trend > 0 ? "text-bad" : trend < 0 ? "text-ok" : "text-ink"}>
                {trend > 0 ? "▲ +" : trend < 0 ? "▼ " : "■ "}
                {(trend * 100).toFixed(1).replace(".", ",")}%
              </b>
            </p>
          )}
          {!isLatest && (
            <button
              type="button"
              onClick={() => setSelectedWeek(null)}
              className="mt-3 text-sm font-semibold text-navy underline-offset-4 hover:underline"
            >
              {t.showLatest}
            </button>
          )}
        </div>
        {staleNow ? (
          <p className="mt-4 flex max-w-2xl gap-2 rounded-lg bg-page border border-line px-3 py-2 text-sm text-muted">
            <Info className="h-4 w-4 shrink-0 translate-y-0.5" /> {t.staleLead(fmtDate(row.week, lang))}
          </p>
        ) : (
          <div className="mt-6 max-w-2xl">
            <div className="text-sm font-medium text-muted mb-2">{t.priceSplit}</div>
            <PriceSplitBar index={shown.art_index} />
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6 min-w-0">
          <Panel title={t.chartTitle}>
            <PriceChart key={product} rows={rows} selected={selectedWeek} onSelect={setSelectedWeek} />
          </Panel>

          {breakdown && (
            <Panel title={t.bdTitle}>
              <PriceBreakdown data={breakdown} />
            </Panel>
          )}

          {!demo && (
            <Panel title={t.srcTitle}>
              <PriceSources product={product} data={breakdown} />
            </Panel>
          )}

          {!demo && <CustomsCheck product={product} />}

          {/* Почему */}
          {card && (
            <Panel>
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-navy-soft text-navy grid place-items-center">
                  <Sparkle className="w-4.5 h-4.5" />
                </span>
                <h2 className="text-lg font-semibold">{t.why}</h2>
              </div>
              <p className="mt-4 text-[17px] leading-relaxed">{aiText(explanation, lang)}</p>

              {card.causes.length > 0 && <h3 className="mt-6 text-sm font-semibold text-muted uppercase tracking-wide">{t.checked}</h3>}
              <ul className={card.causes.length ? "mt-3 divide-y divide-line border-y border-line" : "hidden"}>
                {card.causes.map((c) => (
                  <li key={c.cause_ru} className="flex items-center gap-3 py-2.5 text-[15px]">
                    <span className={`w-6 h-6 rounded-full grid place-items-center shrink-0 ${c.explains ? "bg-ok-soft text-ok" : "bg-page text-muted"}`}>
                      {c.explains ? <Check className="w-3.5 h-3.5" /> : <Cross className="w-3.5 h-3.5" />}
                    </span>
                    <span className="flex-1">{aiText(lang === "ru" ? c.cause_ru : c.cause_uz, lang)}</span>
                    <span className="num font-medium text-ink">{c.change}</span>
                    <span className={`hidden sm:inline text-xs w-24 text-right ${c.explains ? "text-ok" : "text-muted"}`}>
                      {c.explains ? t.explains : t.notExplains}
                    </span>
                  </li>
                ))}
              </ul>
              {card.sources.length > 0 && (
                <>
                  <h3 className="mt-6 text-sm font-semibold text-muted uppercase tracking-wide">{t.sourcesTitle}</h3>
                  <ul className="mt-2 space-y-2 text-sm">
                    {card.sources.map((src) => (
                      <li key={src.url + src.title} className="border-l-2 border-line pl-3">
                        <a href={src.url} target="_blank" rel="noopener noreferrer"
                          className="font-medium text-navy underline-offset-4 hover:underline">{src.title}</a>
                        <span className="ml-2 text-xs text-muted num">{fmtShortDate(src.date)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {autoCard && source === "api" && <AgentInvestigate product={product} week={card.week} onCard={setCard} />}
              <p className="mt-4 flex gap-2 text-xs text-muted">
                <Info className="w-4 h-4 shrink-0" /> {autoCard ? t.whyAuto : t.whyAi}
              </p>
            </Panel>
          )}

          {!demo && (
            <Panel title={<span className="inline-flex items-center gap-2"><Sparkle className="h-5 w-5 text-navy" />{t.askTitle}</span>}>
              <AskPanel product={product} apiAvailable={source === "api"} />
            </Panel>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          {/* Что мне делать */}
          <Panel>
            <div className="text-sm text-muted">{t.family}</div>
            {stale ? (
              <div className="mt-1 text-xl font-bold text-muted">{t.noTrades}</div>
            ) : status !== "green" && hi > 0 ? (
              <>
                <div className={`mt-1 text-3xl font-bold num ${s.text}`}>
                  {fmtSum(lo, lang)}–{fmtSum(hi, lang)} <span className="text-lg font-semibold">{t.sum}</span>
                </div>
                <div className="mt-1 text-sm text-muted">{t.familyNote}</div>
              </>
            ) : (
              <div className="mt-1 text-xl font-bold text-ok">{t.familyNormal}</div>
            )}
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
            <div className="mt-2 text-xs text-muted">{t.mln} {t.sum}/{t.tonUnit}</div>
          </Panel>

          {!demo && (
            <Panel title={t.whatToDo}>
              <Actions product={product} row={row} />
            </Panel>
          )}
        </aside>
      </div>

    </div>
  );
}
