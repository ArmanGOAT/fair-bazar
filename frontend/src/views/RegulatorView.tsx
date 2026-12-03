"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Breakdown, Card, IndexRow, ProductId, SellersResponse } from "@/lib/types";
import { CATEGORIES, isStale, PRODUCTS, statusOf, type Category } from "@/lib/products";
import { fmtMln, fmtShortDate, fmtSum, useLang, type Lang } from "@/lib/i18n";
import { aiText } from "@/lib/uzbek";
import { Lock, ProductIcon } from "@/components/Icons";
import { STATUS_STYLE, StaleBadge, StatusBadge } from "@/components/Status";
import { PriceChart } from "@/components/PriceChart";
import { AnomalyChart, hasScore, RiskChart } from "@/components/RegulatorCharts";
import { CustomsCheck } from "@/components/CustomsCheck";
import { PriceBreakdown } from "@/components/PriceBreakdown";
import { PriceSources } from "@/components/PriceSources";
import { Segmented } from "@/components/ui";

/** Строка списка товаров: последние недели осторожного (row) и чувствительного (model) коридоров. */
type ListItem = { product: ProductId; row: IndexRow; model: IndexRow | null };
/** Выбранный товар: полная история обоих коридоров, продавцы и карточка ИИ. */
type Detail = {
  product: ProductId; rows: IndexRow[]; modelRows: IndexRow[]; sellers: SellersResponse; card: Card | null;
  /** Разбор цены последней недели по коридору сайта (/breakdown); null — нет API. */
  breakdown: Breakdown | null;
};
/** public — осторожный коридор (как на сайте и в канале), model — чувствительный (walk-forward ML-модель). */
type Method = "public" | "model";

// ВНИМАНИЕ: это заглушка для демо. Настоящая защита — на стороне API (/sellers только с токеном).
const DEMO_PASSWORD = "demo";

const FLAG_STYLE: Record<string, string> = {
  крупный_продавец: "bg-navy-soft text-navy",
  синхронный_рост: "bg-bad-soft text-bad",
  не_выставил: "bg-warn-soft text-warn",
  нереальная_цена: "bg-bad-soft text-bad",
};

// Тексты тревог приходят из src/models/alerts.py по-русски; для узбекского переводим известные шаблоны.
const ALERT_UZ: [RegExp, string][] = [
  [/индекс (\d+)% вторую неделю подряд/g, "indeks $1% ikkinçi hafta ketma-ket"],
  [/необычное поведение рынка/g, "bozorning ğayrioddiy xatti-harakati"],
  [/вероятность выхода за коридор (\d+)%/g, "koridordan çiqiş ehtimoli $1%"],
  [/ранний сигнал: индекс (\d+)% и растёт/g, "erta signal: indeks $1% va ösmoqda"],
];
const alertText = (text: string, lang: Lang) => (lang === "ru" ? text : ALERT_UZ.reduce((s, [re, to]) => s.replace(re, to), text));

/** Разбор цены под верх нормы ML-модели: импорт и налоги те же, меняются надбавка до верха нормы и необъяснённая часть. */
function withHigh(b: Breakdown, high: number): Breakdown {
  const unexplained = Math.max(0, b.price - high);
  return {
    ...b, high, unexplained, price_below_norm: b.price <= high,
    steps: b.steps.map((s) => (s.key === "unexplained" ? { ...s, value: unexplained } : s)),
  };
}

const pct1 = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")}%`;

function Gate({ onOk }: { onOk: () => void }) {
  const { t } = useLang();
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-line bg-surface p-7 shadow-sm">
        <span className="w-12 h-12 rounded-xl bg-navy-soft text-navy grid place-items-center">
          <Lock className="w-6 h-6" />
        </span>
        <h1 className="mt-4 text-2xl font-bold">{t.regTitle}</h1>
        <p className="mt-2 text-sm text-muted leading-relaxed">{t.regLead}</p>
        <form
          className="mt-6 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (value === DEMO_PASSWORD) {
              sessionStorage.setItem("reg", "1");
              onOk();
            } else setError(true);
          }}
        >
          <label className="block text-sm font-medium" htmlFor="pw">{t.password}</label>
          <input id="pw" type="password" value={value} autoComplete="off"
            onChange={(e) => { setValue(e.target.value); setError(false); }}
            className={`w-full rounded-lg border px-3 py-2.5 bg-surface ${error ? "border-bad" : "border-line"}`} />
          {error && <p className="text-sm text-bad">{t.wrongPassword}</p>}
          <button className="w-full rounded-lg bg-navy px-4 py-2.5 font-semibold text-white hover:bg-navy-dark">{t.enter}</button>
          <p className="text-xs text-muted">{t.demoPassword}</p>
        </form>
      </div>
    </div>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-line p-3">
      <div className="text-xs text-muted leading-snug">{label}</div>
      <div className={`mt-1 text-xl font-bold num ${tone ?? ""}`}>{value}</div>
    </div>
  );
}

function MethodTabs({ method, onChange, hasModel }: { method: Method; onChange: (m: Method) => void; hasModel: boolean }) {
  const { t } = useLang();
  const tabs: { value: Method; title: string }[] = [
    { value: "model", title: t.methodSens },
    { value: "public", title: t.methodSafe },
  ];
  return (
    <div className="grid gap-2 sm:grid-cols-2" role="tablist">
      {tabs.map((tab) => {
        const on = method === tab.value;
        const off = tab.value === "model" && !hasModel;
        return (
          <button key={tab.value} role="tab" aria-selected={on} disabled={off} onClick={() => onChange(tab.value)}
            className={`rounded-lg border px-4 py-2.5 text-left transition-colors ${
              on ? "border-navy bg-navy-soft ring-1 ring-navy" : off ? "border-line bg-page opacity-60 cursor-not-allowed" : "border-line bg-surface hover:border-muted"}`}>
            <div className={`font-semibold ${on ? "text-navy" : ""}`}>{tab.title}</div>
            {off && <div className="text-xs text-muted leading-snug">{t.noModel}</div>}
          </button>
        );
      })}
    </div>
  );
}

function ProductList({ list, active, method, latestWeek, onPick }: {
  list: ListItem[]; active: ProductId; method: Method; latestWeek: string; onPick: (p: ProductId) => void;
}) {
  const { lang, t } = useLang();
  const [category, setCategory] = useState<Category | "all">("all");
  const [query, setQuery] = useState("");
  const norm = (x: string) => x.toLowerCase().replace(/ё/g, "е");
  const q = norm(query.trim());
  const rowOf = (d: ListItem) => (method === "model" && d.model ? d.model : d.row);
  const old = (d: ListItem) => isStale(d.row, latestWeek);
  const items = list
    .filter((d) => category === "all" || PRODUCTS[d.product].category === category)
    .filter((d) => {
      const x = PRODUCTS[d.product];
      return !q || [x.ru, x.uz, x.shortRu, x.shortUz].some((n) => norm(n).includes(q));
    })
    // Свежие — по убыванию индекса; товары без свежих торгов — серые, в конце
    .sort((a, b) => (old(a) !== old(b) ? (old(a) ? 1 : -1) : rowOf(b).art_index - rowOf(a).art_index));
  return (
    <section className="rounded-xl border border-line bg-surface p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {/* На телефоне категории прокручиваются вбок, а не ломают ширину страницы */}
        <div className="max-w-full overflow-x-auto [&_button]:whitespace-nowrap">
          <Segmented<Category | "all">
            label={t.categoryLabel}
            value={category}
            onChange={setCategory}
            options={[{ value: "all", label: t.categoryAll }, ...CATEGORIES.map((c) => ({ value: c, label: t.categories[c] }))]}
          />
        </div>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.productSearch} aria-label={t.searchLabel}
          className="min-w-0 flex-1 sm:max-w-56 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm" />
      </div>
      <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" role="tablist">
        {items.map((d) => {
          const r = rowOf(d);
          const stale = old(d);
          const on = d.product === active;
          return (
            <button key={d.product} role="tab" aria-selected={on} onClick={() => onPick(d.product)}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                on ? "border-navy ring-1 ring-navy bg-surface" : "border-line hover:border-muted"} ${stale ? "bg-page text-muted" : "bg-surface"}`}>
              <span className="flex min-w-0 items-center gap-2">
                <ProductIcon name={PRODUCTS[d.product].icon} className={`w-4 h-4 shrink-0 ${stale ? "text-muted" : "text-navy"}`} />
                <span className="truncate font-medium">{lang === "ru" ? PRODUCTS[d.product].shortRu : PRODUCTS[d.product].shortUz}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="num font-semibold">{stale ? "—" : `${Math.round(r.art_index * 100)}%`}</span>
                <span className={`w-2.5 h-2.5 rounded-full ${stale ? "bg-line" : STATUS_STYLE[statusOf(r)].dot}`} />
              </span>
            </button>
          );
        })}
        {items.length === 0 && <p className="col-span-full text-sm text-muted">{t.noData}</p>}
      </div>
    </section>
  );
}

export function RegulatorView({ list, detail }: { list: ListItem[]; detail: Detail | null }) {
  const { t } = useLang();
  const router = useRouter();
  const [authed, setAuthed] = useState(false);
  // По умолчанию — чувствительный коридор: кабинет для раннего обнаружения, проверка — вручную
  const [method, setMethod] = useState<Method>("model");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (sessionStorage.getItem("reg") === "1") setAuthed(true);
  }, []);

  if (!authed) return <Gate onOk={() => setAuthed(true)} />;
  if (!detail) return <p className="mx-auto max-w-6xl px-4 py-16 text-muted">{t.noData}</p>;

  const latestWeek = list.reduce((a, d) => (d.row.week > a ? d.row.week : a), "");
  const pick = (p: ProductId) => startTransition(() => router.push(`/regulator?product=${p}`, { scroll: false }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-navy">
            <Lock className="w-3.5 h-3.5" /> {t.regTitle}
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{t.regSummary} {fmtShortDate(latestWeek)}</h1>
        </div>
        <button onClick={() => { sessionStorage.removeItem("reg"); setAuthed(false); }}
          className="text-sm text-muted hover:text-ink underline underline-offset-4">{t.logout}</button>
      </div>

      {/* Нет ML-модели (мало истории) — выбран осторожный, чувствительный неактивен с подписью «для ML мало истории» */}
      <MethodTabs method={detail.modelRows.length > 0 ? method : "public"} onChange={setMethod} hasModel={detail.modelRows.length > 0} />
      <ProductList list={list} active={detail.product} method={method} latestWeek={latestWeek} onPick={pick} />

      <div className={`transition-opacity ${pending ? "opacity-50" : ""}`}>
        {/* key: при смене товара выбранная неделя и окно графика сбрасываются */}
        <Cabinet key={detail.product} detail={detail} method={method} latestWeek={latestWeek} />
      </div>
    </div>
  );
}

function Cabinet({ detail, method: wanted, latestWeek }: { detail: Detail; method: Method; latestWeek: string }) {
  const { lang, t } = useLang();
  const { product, sellers, card } = detail;
  // Нет ML-модели (мало истории) — только осторожный коридор
  const method: Method = wanted === "model" && detail.modelRows.length > 0 ? "model" : "public";
  const rows = method === "model" ? detail.modelRows : detail.rows;
  const [week, setWeek] = useState<string | null>(null);
  const last = rows[rows.length - 1];
  const row = rows.find((r) => r.week === week) ?? last;
  const isLast = row.week === last.week;
  const status = statusOf(row);
  const stale = isLast && isStale(row, latestWeek);
  const risk = row.risk ?? (isLast ? row.prob_exit : null);
  const alert = row.alert_regulator;
  const reason = (lang === "ru" ? row.anomaly_reason : row.anomaly_reason_uz) || "";
  // Разбор — за последнюю неделю; для ML-model верх нормы берём из модели, чтобы цифры совпадали с графиком
  const breakdown = detail.breakdown && (method === "model" ? withHigh(detail.breakdown, last.high) : detail.breakdown);
  // Крупный продавец без флагов: поясняем, почему доля сама по себе — не флаг
  const biggest = sellers.shares.reduce<(typeof sellers.shares)[number] | null>((a, s) => (!a || s.share > a.share ? s : a), null);
  const flagsBySeller = new Map<string, typeof sellers.flags>();
  sellers.flags.forEach((f) => flagsBySeller.set(f.seller, [...(flagsBySeller.get(f.seller) ?? []), f]));

  return (
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6 min-w-0">
          {alert && (
            <div role="alert" className="rounded-xl border border-bad/30 bg-bad-soft px-4 py-3 text-bad">
              <b>{t.alertLabel}:</b> {alertText(alert, lang)}
              {" "}<span className="text-sm opacity-80">· {fmtShortDate(row.week)}</span>
            </div>
          )}

          <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">
                {lang === "ru" ? PRODUCTS[product].ru : PRODUCTS[product].uz} · {t.regWeek} {fmtShortDate(row.week)}
              </h2>
              <div className="flex items-center gap-3">
                {!isLast && (
                  <button onClick={() => setWeek(null)} className="text-sm text-navy underline underline-offset-4">{t.regLatest}</button>
                )}
                {stale ? <StaleBadge /> : <StatusBadge status={status} />}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
              <Metric label={t.price} value={fmtMln(row.price, t, 2)} />
              <Metric label={t.regNorm} value={fmtMln(row.high, t, 2)} />
              <Metric label={t.indexWord} value={pct1(row.art_index)} tone={STATUS_STYLE[status].text} />
              <Metric label={t.probExit} value={risk == null || Number.isNaN(risk) ? "—" : `${Math.round(risk * 100)}%`} />
              <Metric label={t.anomaly}
                value={hasScore(row) ? `${Math.round((row.anomaly_pctl as number) * 100)} / 100` : t.noDigest}
                tone={hasScore(row) ? ((row.anomaly_pctl as number) >= 0.95 ? "text-bad" : "") : "text-muted text-base"} />
            </div>
            {reason && <p className="mt-3 text-sm text-bad">{t.anomaly}: {reason}</p>}

            <div className="mt-6">
              <PriceChart
                key={method}
                hideNote
                rows={rows}
                selected={row.week}
                onSelect={setWeek}
                below={(axis) => (
                  <>
                    {breakdown && (
                      <div className="mt-6 border-t border-line pt-4">
                        <h3 className="mb-4 text-lg font-semibold">{t.bdTitle}</h3>
                        <PriceBreakdown data={breakdown} />
                      </div>
                    )}
                    <div className="mt-6 border-t border-line pt-4">
                      <h3 className="mb-4 text-lg font-semibold">{t.srcTitle}</h3>
                      <PriceSources product={product} data={breakdown} />
                    </div>
                    <RiskChart rows={rows} axis={axis} selected={row.week} onSelect={setWeek}
                      note={method === "public" ? t.riskNoData : undefined} />
                    <AnomalyChart rows={rows} axis={axis} selected={row.week} onSelect={setWeek} />
                  </>
                )}
              />
            </div>
          </section>

          {product !== "ai92" && <CustomsCheck product={product} />}

          <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-lg font-semibold">{sellers.since ? t.sellersSince(fmtShortDate(sellers.since)) : t.sellers}</h2>
            {sellers.shares.length === 0 ? (
              <p className="mt-3 rounded-lg bg-page px-4 py-3 text-sm text-muted">{t.noSellers}</p>
            ) : (<>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="text-left text-muted border-b border-line">
                    <th className="font-medium py-2">{t.seller}</th>
                    <th className="font-medium py-2 text-right">{t.offered}</th>
                    <th className="font-medium py-2 pl-4 w-44">{t.share}</th>
                    <th className="font-medium py-2">{t.flags}</th>
                  </tr>
                </thead>
                <tbody>
                  {sellers.shares.map((sh) => {
                    const big = sh.share >= 0.35;
                    return (
                      <tr key={sh.seller} className="border-b border-line align-top">
                        <td className="py-3 font-medium">{sh.seller}</td>
                        <td className="py-3 text-right num">{fmtSum(sh.offered_t, lang)}</td>
                        <td className="py-3 pl-4">
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 rounded-full bg-page overflow-hidden">
                              <div className={`h-full rounded-full ${big ? "bg-bad" : "bg-navy"}`} style={{ width: `${sh.share * 100}%` }} />
                            </div>
                            <span className="num w-10 text-right">{Math.round(sh.share * 100)}%</span>
                          </div>
                        </td>
                        <td className="py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {(flagsBySeller.get(sh.seller) ?? []).map((f) => (
                              <span key={f.flag} title={f.details}
                                className={`rounded px-2 py-0.5 text-xs font-medium ${FLAG_STYLE[f.flag] ?? "bg-page"}`}>
                                {t.flagNames[f.flag] ?? f.flag}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {sellers.flags.length > 0 ? (
              <ul className="mt-4 space-y-1.5 text-sm text-muted">
                {sellers.flags.map((f, i) => (
                  <li key={i}>
                    <b className="text-ink">{f.seller}</b> — {t.flagNames[f.flag] ?? f.flag}: {f.details}
                  </li>
                ))}
              </ul>
            ) : (
              <>
                <p className="mt-4 text-sm text-ok">{t.noFlags}</p>
                {biggest && biggest.share >= 0.35 && <p className="mt-1 text-sm text-muted">{t.bigShareNote(biggest.seller)}</p>}
              </>
            )}
            <details className="mt-4 text-sm text-muted">
              <summary className="cursor-pointer select-none">{t.flagsHelpTitle}</summary>
              <ul className="mt-2 space-y-1">
                {Object.entries(t.flagHelp).map(([code, text]) => (
                  <li key={code}>
                    <b className="text-ink">{t.flagNames[code]}</b> — {text}
                  </li>
                ))}
              </ul>
              <p className="mt-2">{t.flagsHelpNote}</p>
            </details>
            </>)}
          </section>
        </div>

        {card && (
          <aside className="rounded-xl border border-line bg-surface p-5 sm:p-6 h-fit">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted">{t.caseCard}</div>
            <h2 className="mt-1 text-lg font-semibold">
              {lang === "ru" ? PRODUCTS[card.product].ru : PRODUCTS[card.product].uz} · {fmtShortDate(card.week)}
            </h2>
            <div className="mt-2 inline-block rounded bg-page px-2 py-0.5 text-sm font-medium">{t.caseVerdicts[card.verdict] ?? card.verdict}</div>
            <p className="mt-4 leading-relaxed text-[15px]">{aiText(lang === "ru" ? card.explanation_ru : card.explanation_uz, lang)}</p>
            <ul className="mt-4 space-y-1.5 text-sm">
              {card.causes.map((c) => (
                <li key={c.cause_ru} className="flex justify-between gap-3">
                  <span className={c.explains ? "text-ok" : "text-muted"}>{c.explains ? "✓" : "✕"} {aiText(lang === "ru" ? c.cause_ru : c.cause_uz, lang)}</span>
                  <span className="num">{c.change}</span>
                </li>
              ))}
            </ul>
            {card.sources.length > 0 && <h3 className="mt-5 text-sm font-semibold">{t.sources}</h3>}
            <ul className="mt-2 space-y-2 text-sm">
              {card.sources.map((src) => (
                <li key={src.url + src.title} className="border-l-2 border-line pl-3">
                  <a href={src.url} target="_blank" rel="noopener noreferrer"
                    className="text-navy underline-offset-4 hover:underline">{src.title}</a>
                  <div className="text-xs text-muted num">{fmtShortDate(src.date)}</div>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
  );
}
