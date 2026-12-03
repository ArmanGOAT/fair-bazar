"use client";

import { useEffect, useState } from "react";
import type { Card, IndexRow, ProductId, SellersResponse } from "@/lib/types";
import { isStale, PRODUCTS, statusOf } from "@/lib/products";
import { fmtMln, fmtShortDate, fmtSum, useLang } from "@/lib/i18n";
import { aiText } from "@/lib/uzbek";
import { Lock, ProductIcon } from "@/components/Icons";
import { STATUS_STYLE, StaleBadge, StatusBadge } from "@/components/Status";

type Item = { product: ProductId; row: IndexRow; sellers: SellersResponse; card: Card | null };

// ВНИМАНИЕ: это заглушка для демо. Настоящая защита — на стороне API (/sellers только с токеном).
const DEMO_PASSWORD = "demo";

const FLAG_STYLE: Record<string, string> = {
  крупный_продавец: "bg-navy-soft text-navy",
  синхронный_рост: "bg-bad-soft text-bad",
  не_выставил: "bg-warn-soft text-warn",
  нереальная_цена: "bg-bad-soft text-bad",
};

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

export function RegulatorView({ data }: { data: Item[] }) {
  const { lang, t } = useLang();
  const [authed, setAuthed] = useState(false);
  const [active, setActive] = useState<ProductId>("propane");

  useEffect(() => {
    if (sessionStorage.getItem("reg") === "1") setAuthed(true);
  }, []);

  if (!authed) return <Gate onOk={() => setAuthed(true)} />;

  // Выбранного товара может не быть (пропущен без данных) — берём первый доступный
  const item = data.find((d) => d.product === active) ?? data[0];
  if (!item) return <p className="mx-auto max-w-6xl px-4 py-16 text-muted">{t.noData}</p>;
  const { row, sellers, card } = item;
  const status = statusOf(row);
  const latestWeek = data.reduce((a, d) => (d.row.week > a ? d.row.week : a), "");
  const stale = isStale(row, latestWeek);
  // Крупный продавец без флагов: поясняем, почему доля сама по себе — не флаг
  const biggest = sellers.shares.reduce<(typeof sellers.shares)[number] | null>((a, s) => (!a || s.share > a.share ? s : a), null);
  const flagsBySeller = new Map<string, typeof sellers.flags>();
  sellers.flags.forEach((f) => flagsBySeller.set(f.seller, [...(flagsBySeller.get(f.seller) ?? []), f]));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-navy">
            <Lock className="w-3.5 h-3.5" /> {t.regTitle}
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{t.regSummary} {fmtShortDate(row.week)}</h1>
        </div>
        <button onClick={() => { sessionStorage.removeItem("reg"); setAuthed(false); }}
          className="text-sm text-muted hover:text-ink underline underline-offset-4">{t.logout}</button>
      </div>

      {/* Вкладки товаров */}
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5" role="tablist">
        {data.map((d) => {
          const st = statusOf(d.row);
          const old = isStale(d.row, latestWeek);
          const on = d.product === active;
          return (
            <button key={d.product} role="tab" aria-selected={on} onClick={() => setActive(d.product)}
              className={`flex items-center justify-between gap-3 rounded-xl border bg-surface p-4 text-left transition-colors ${
                on ? "border-navy ring-1 ring-navy" : "border-line hover:border-muted"}`}>
              <span className="flex items-center gap-3">
                <ProductIcon name={PRODUCTS[d.product].icon} className="w-5 h-5 text-navy" />
                <span className="font-semibold">{lang === "ru" ? PRODUCTS[d.product].ru : PRODUCTS[d.product].uz}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="text-sm num font-semibold">{old ? "—" : `${Math.round(d.row.art_index * 100)}%`}</span>
                <span className={`w-3 h-3 rounded-full ${old ? "bg-line" : STATUS_STYLE[st].dot}`} />
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6 min-w-0">
          <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{t.regIndicators}</h2>
              {stale ? <StaleBadge /> : <StatusBadge status={status} />}
            </div>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Metric label={t.price} value={fmtMln(row.price, t, 2)} />
              <Metric label={t.regNorm} value={fmtMln(row.high, t, 2)} />
              <Metric label={t.indexWord} value={`${(row.art_index * 100).toFixed(1).replace(".", ",")}%`} tone={STATUS_STYLE[status].text} />
              <Metric label={t.probExit} value={`${Math.round(row.prob_exit * 100)}%`} />
            </div>
            <div className="mt-3 text-sm text-muted">
              {t.anomaly}: <b className="text-ink num">{Math.round(row.anomaly_pctl * 100)}</b> / 100
            </div>
          </section>

          <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-lg font-semibold">{t.sellers}</h2>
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
    </div>
  );
}
