"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { IndexRow, ProductId } from "@/lib/types";
import { fmtDate, useLang } from "@/lib/i18n";
import { isDemo, PRODUCTS, statusOf, type Status } from "@/lib/products";
import { TrafficCard } from "@/components/TrafficCard";
import { ArrowRight, Info } from "@/components/Icons";
import { SourceBadge } from "@/components/SourceBadge";
import { STATUS_STYLE } from "@/components/Status";
import { Segmented } from "@/components/ui";
import { TelegramLink } from "@/components/Telegram";

type Series = { product: ProductId; rows: IndexRow[] };
type StatusFilter = "all" | Status;
type Sort = "overpay" | "latest" | "name" | "price";

export function HomeView({ series, source }: { series: Series[]; source: string }) {
  const { lang, t } = useLang();
  // Последняя неделя, по которой есть данные хотя бы у одного товара
  const latestWeek = series.reduce((a, s) => {
    const w = s.rows.at(-1)?.week ?? "";
    return w > a ? w : a;
  }, "");

  const [status, setStatus] = useState<StatusFilter>("all");
  const [showDemo, setShowDemo] = useState(true);
  const [sort, setSort] = useState<Sort>("overpay");

  // Текущие данные каждого товара: последняя строка ряда
  const items = useMemo(
    () =>
      series
        .map((s) => ({ product: s.product, row: s.rows.at(-1) }))
        .filter((i): i is { product: ProductId; row: IndexRow } => i.row !== undefined),
    [series],
  );

  const name = (p: ProductId) => (lang === "ru" ? PRODUCTS[p].ru : PRODUCTS[p].uz);
  const base = items.filter((i) => showDemo || !isDemo(i.product));
  const counts = { green: 0, yellow: 0, red: 0 };
  base.forEach((i) => counts[statusOf(i.row)]++);

  const visible = base
    .filter((i) => status === "all" || statusOf(i.row) === status)
    .sort((a, b) => {
      switch (sort) {
        case "overpay":
          return b.row.art_index - a.row.art_index;
        case "latest":
          // Сначала товары с самыми свежими торгами; при равенстве — по переплате
          return b.row.week.localeCompare(a.row.week) || b.row.art_index - a.row.art_index;
        case "price":
          return b.row.price - a.row.price;
        case "name":
          return name(a.product).localeCompare(name(b.product), lang);
      }
    });

  const reset = () => {
    setStatus("all");
    setShowDemo(true);
    setSort("overpay");
  };

  return (
    <>
      <section className="bg-surface border-b border-line">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14 grid gap-8 lg:grid-cols-[1fr_340px] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
              <span>
                {t.heroWeek} <b className="text-ink">{latestWeek && fmtDate(latestWeek, lang)}</b>
              </span>
              <SourceBadge source={source} />
            </div>
            <h1 className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight">{t.heroTitle}</h1>
            <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-muted">{t.heroLead}</p>

            <div className="mt-6 flex flex-wrap gap-2 text-sm">
              {(["red", "yellow", "green"] as const).map((s) =>
                counts[s] ? (
                  <span key={s} className={`rounded-md px-3 py-1.5 font-medium ${
                    s === "red" ? "bg-bad-soft text-bad" : s === "yellow" ? "bg-warn-soft text-warn" : "bg-ok-soft text-ok"}`}>
                    {{ red: t.red, yellow: t.yellow, green: t.green }[s]}: <b className="num">{counts[s]}</b>
                  </span>
                ) : null,
              )}
            </div>
            <TelegramLink className="mt-6 inline-flex items-center gap-2 rounded-lg border border-navy px-4 py-2.5 text-sm font-semibold text-navy transition-colors hover:bg-navy-soft">
              {t.tgSubscribe}
            </TelegramLink>
          </div>

          {/* Как читать оценку: пороги совпадают с statusOf (src/lib/products.ts) */}
          <aside className="rounded-xl border border-line bg-page p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{t.legendTitle}</h2>
            <ul className="mt-3 space-y-3">
              {(["green", "yellow", "red"] as const).map((st) => (
                <li key={st} className="flex gap-3">
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_STYLE[st].dot}`} />
                  <div className="text-sm leading-snug">
                    <b className={STATUS_STYLE[st].text}>{{ green: t.green, yellow: t.yellow, red: t.red }[st]}</b>
                    <span className="text-muted"> — {t.legend[st]}</span>
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        {/* Фильтры */}
        <div className="mb-6 flex flex-wrap items-end gap-x-5 gap-y-4">
          <div className="flex flex-col gap-1.5 text-sm">
            <span className="text-muted font-medium">{t.status}</span>
            <Segmented<StatusFilter>
              label={t.status}
              value={status}
              onChange={setStatus}
              options={[
                { value: "all", label: t.filterAll },
                { value: "green", label: t.greenShort },
                { value: "yellow", label: t.yellowShort },
                { value: "red", label: t.redShort },
              ]}
            />
          </div>

          <div className="flex flex-col gap-1.5 text-sm">
            <span className="text-muted font-medium">{t.sortBy}</span>
            <Segmented<Sort>
              label={t.sortBy}
              value={sort}
              onChange={setSort}
              options={[
                { value: "overpay", label: t.sortOverpay },
                { value: "latest", label: t.sortLatest },
                { value: "name", label: t.sortName },
                { value: "price", label: t.sortPrice },
              ]}
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-ink pb-2">
            <input type="checkbox" checked={showDemo} onChange={(e) => setShowDemo(e.target.checked)} className="h-4 w-4 accent-navy" />
            {t.filterDemo}
          </label>

          <button
            type="button"
            onClick={reset}
            className="ml-auto rounded-lg bg-bad px-4 py-2 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90 active:opacity-80"
          >
            {t.reset}
          </button>
        </div>

        {visible.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((i) => (
              <TrafficCard key={i.product} product={i.product} row={i.row} latestWeek={latestWeek} />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-line p-8 text-center text-muted">{t.noResults}</p>
        )}

        <div className="mt-6 flex gap-3 rounded-lg border border-line bg-surface p-4 text-sm text-muted">
          <Info className="w-5 h-5 shrink-0 text-navy" />
          <p>{t.disclaimer}</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-4">
        <div className="rounded-xl border border-line bg-surface p-6 sm:p-8">
          <h2 className="text-2xl font-bold tracking-tight">{t.methodTitle}</h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {t.steps.map(([title, text], i) => (
              <li key={title}>
                <span className="inline-grid place-items-center w-8 h-8 rounded-full bg-navy text-white text-sm font-semibold num">{i + 1}</span>
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
              </li>
            ))}
          </ol>
          <Link href="/method" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-navy">
            {t.more} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
