"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import type { IndexRow, ProductId } from "@/lib/types";
import { fmtDate, getDict, useLang, type Dict, type Lang } from "@/lib/i18n";
import { CATEGORIES, isDemo, isStale, PRODUCTS, statusOf, type Category, type Status } from "@/lib/products";
import { TrafficCard } from "@/components/TrafficCard";
import { ProductRow } from "@/components/ProductRow";
import { ArrowRight } from "@/components/Icons";
import { SourceBadge } from "@/components/SourceBadge";
import { STATUS_STYLE } from "@/components/Status";
import { Segmented } from "@/components/ui";
import { TelegramLink } from "@/components/Telegram";

type Series = { product: ProductId; rows: IndexRow[] };
type StatusFilter = "all" | Status;
type Sort = "overpay" | "latest" | "name" | "price";
type View = "cards" | "list";

/** Для поиска: регистр, ё/е и узбекские буквы (ş→s, ö→o, o‘→o …) не важны. */
const norm = (s: string) =>
  s.toLowerCase().replace(/ё/g, "е").replace(/ş/g, "s").replace(/ç/g, "c").replace(/ö/g, "o").replace(/ğ/g, "g")
    .replace(/ü/g, "u").replace(/[‘’ʻ'`-]/g, "").replace(/sh/g, "s").replace(/ch/g, "c");

export function HomeView({ series, source }: { series: Series[]; source: string }) {
  const { lang, t } = useLang();
  // Последняя неделя, по которой есть данные хотя бы у одного товара
  const latestWeek = series.reduce((a, s) => {
    const w = s.rows.at(-1)?.week ?? "";
    return w > a ? w : a;
  }, "");

  const [status, setStatus] = useState<StatusFilter>("all");
  // Демо-макеты по умолчанию скрыты: на главной сначала только настоящие товары биржи
  const [showDemo, setShowDemo] = useState(false);
  const [sort, setSort] = useState<Sort>("overpay");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | Category>("all");
  const [view, setView] = useState<View>("cards");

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
  // Товары без свежих торгов в счётчики статусов не входят и показываются только во «Все» (в конце списка)
  const fresh = (i: { row: IndexRow }) => !isStale(i.row, latestWeek);
  const counts = { green: 0, yellow: 0, red: 0 };
  base.filter(fresh).forEach((i) => counts[statusOf(i.row)]++);

  const q = norm(query.trim());
  const matches = (p: ProductId) => {
    const x = PRODUCTS[p];
    return [x.ru, x.uz, x.shortRu, x.shortUz].some((n) => norm(n).includes(q));
  };
  const visible = base
    .filter((i) => (status === "all" ? true : fresh(i) && statusOf(i.row) === status))
    .filter((i) => category === "all" || PRODUCTS[i.product].category === category)
    .filter((i) => !q || matches(i.product))
    .sort((a, b) => {
      if (fresh(a) !== fresh(b)) return fresh(a) ? -1 : 1;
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

  // Без поиска и выбранной категории товары идут разделами по категориям; иначе — одним списком
  const grouped = !q && category === "all";
  const groups = grouped
    ? CATEGORIES.map((c) => ({ key: c, title: t.categories[c], items: visible.filter((i) => PRODUCTS[i.product].category === c) }))
        .filter((g) => g.items.length > 0)
    : [{ key: "all", title: "", items: visible }];

  const reset = () => {
    setStatus("all");
    setShowDemo(false);
    setSort("overpay");
    setQuery("");
    setCategory("all");
  };
  const changed = status !== "all" || showDemo || sort !== "overpay" || !!query || category !== "all";

  return (
    <>
      <section className="bg-surface border-b border-line">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14 grid gap-8 lg:grid-cols-[1fr_340px] lg:items-center">
          {/* Текст на обоих языках лежит в одной ячейке сетки, неактивный — невидимый: блок занимает высоту
              большего из двух, и при смене языка ничего не прыгает */}
          <BothLangs lang={lang} render={(tt, ll) => (
            <div>
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
                <span>
                  {tt.heroWeek} <b className="text-ink">{latestWeek && fmtDate(latestWeek, ll)}</b>
                </span>
                <SourceBadge source={source} />
              </div>
              <h1 className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight">{tt.heroTitle}</h1>
              <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-muted">{tt.heroLead}</p>

              <div className="mt-6 flex flex-wrap gap-2 text-sm">
                {(["red", "yellow", "green"] as const).map((s) =>
                  counts[s] ? (
                    <span key={s} className={`rounded-md px-3 py-1.5 font-medium ${
                      s === "red" ? "bg-bad-soft text-bad" : s === "yellow" ? "bg-warn-soft text-warn" : "bg-ok-soft text-ok"}`}>
                      {{ red: tt.red, yellow: tt.yellow, green: tt.green }[s]}: <b className="num">{counts[s]}</b>
                    </span>
                  ) : null,
                )}
              </div>
              <TelegramLink className="mt-6 inline-flex items-center gap-2 rounded-lg border border-navy px-4 py-2.5 text-sm font-semibold text-navy transition-colors hover:bg-navy-soft">
                {tt.tgSubscribe}
              </TelegramLink>
            </div>
          )} />

          {/* Как читать оценку: пороги совпадают с statusOf (src/lib/products.ts) */}
          <aside className="rounded-xl border border-line bg-page p-5">
            <BothLangs lang={lang} render={(tt) => (
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{tt.legendTitle}</h2>
                <ul className="mt-3 space-y-3">
                  {(["green", "yellow", "red"] as const).map((st) => (
                    <li key={st} className="flex gap-3">
                      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_STYLE[st].dot}`} />
                      <div className="text-sm leading-snug">
                        <b className={STATUS_STYLE[st].text}>{{ green: tt.green, yellow: tt.yellow, red: tt.red }[st]}</b>
                        <span className="text-muted"> — {tt.legend[st]}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )} />
          </aside>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        {/* Поиск и вид */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <span className="sr-only">{t.searchLabel}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden>
              <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-xl border border-line bg-surface py-3 pl-11 pr-10 text-[15px] shadow-sm outline-none transition-colors placeholder:text-muted focus:border-navy focus:ring-2 focus:ring-navy/15 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label={t.clearSearch}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-lg leading-none text-muted hover:bg-page hover:text-ink">×</button>
            )}
          </label>
          <Segmented<View>
            label={t.viewLabel}
            value={view}
            onChange={setView}
            options={[{ value: "cards", label: t.viewCards }, { value: "list", label: t.viewList }]}
          />
        </div>

        {/* Категории: на телефоне листаются вбок */}
        <div className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none]">
          <div className="flex w-max gap-2" role="group" aria-label={t.categoryLabel}>
            {(["all", ...CATEGORIES] as const).map((c) => {
              const n = c === "all" ? base.length : base.filter((i) => PRODUCTS[i.product].category === c).length;
              if (c !== "all" && n === 0) return null;
              const on = category === c;
              return (
                <button key={c} type="button" aria-pressed={on} onClick={() => setCategory(c)}
                  className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    on ? "border-navy bg-navy text-white" : "border-line bg-surface text-ink hover:border-navy hover:text-navy"}`}>
                  {c === "all" ? t.categoryAll : t.categories[c]} <span className={`num ${on ? "text-white/70" : "text-muted"}`}>{n}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Статус, сортировка, демо */}
        <div className="mb-6 flex flex-wrap items-end gap-x-5 gap-y-3">
          <div className="flex max-w-full flex-col gap-1.5 text-sm">
            <span className="text-muted font-medium">{t.status}</span>
            <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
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
          </div>

          <div className="flex max-w-full flex-col gap-1.5 text-sm">
            <span className="text-muted font-medium">{t.sortBy}</span>
            <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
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
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-ink pb-2">
            <input type="checkbox" checked={showDemo} onChange={(e) => setShowDemo(e.target.checked)} className="h-4 w-4 accent-navy" />
            {t.filterDemo}
          </label>

          <button
            type="button"
            onClick={reset}
            disabled={!changed}
            className="ml-auto rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink shadow-sm transition-colors hover:border-navy hover:text-navy disabled:cursor-default disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ink"
          >
            {t.reset}
          </button>
        </div>

        {query.trim() && <p className="mb-3 text-sm text-muted">{t.foundCount(visible.length)}</p>}

        {visible.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line p-8 text-center text-muted">{t.noResults}</p>
        ) : (
          <div className="space-y-8">
            {groups.map((g) => (
              <div key={g.key}>
                {g.title && (
                  <h2 className="mb-3 flex items-baseline gap-2 text-lg font-semibold">
                    {g.title} <span className="text-sm font-medium text-muted num">{g.items.length}</span>
                  </h2>
                )}
                {view === "cards" ? (
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {g.items.map((i) => (
                      <TrafficCard key={i.product} product={i.product} row={i.row} latestWeek={latestWeek} />
                    ))}
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line shadow-sm">
                    {g.items.map((i) => (
                      <ProductRow key={i.product} product={i.product} row={i.row} latestWeek={latestWeek} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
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

/** Рисует содержимое на обоих языках в одной ячейке сетки; видно только текущий язык. */
function BothLangs({ lang, render }: { lang: Lang; render: (t: Dict, lang: Lang) => ReactNode }) {
  return (
    <div className="grid">
      {(["ru", "uz"] as const).map((l) => (
        <div key={l} className={`[grid-area:1/1] min-w-0 ${l === lang ? "" : "invisible"}`} aria-hidden={l !== lang}>
          {render(getDict(l), l)}
        </div>
      ))}
    </div>
  );
}
