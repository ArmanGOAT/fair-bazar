"use client";

import Link from "next/link";
import type { IndexRow, ProductId } from "@/lib/types";
import { isDemo, isStale, PRODUCTS, statusOf } from "@/lib/products";
import { fmtDate, fmtMln, useLang } from "@/lib/i18n";
import { ArrowRight, ProductIcon } from "./Icons";
import { STALE_STYLE, STATUS_STYLE, StaleBadge, StatusBadge } from "./Status";
import { PriceSplitBar } from "./PriceSplitBar";

export function TrafficCard({ product, row, latestWeek }: { product: ProductId; row: IndexRow; latestWeek: string }) {
  const { lang, t } = useLang();
  const status = statusOf(row);
  const name = lang === "ru" ? PRODUCTS[product].ru : PRODUCTS[product].uz;
  // Товар давно не торговался (например, мука на бирже — с 08.2025): серая карточка «Нет торгов» и дата последних торгов.
  const stale = isStale(row, latestWeek);
  const s = stale ? STALE_STYLE : STATUS_STYLE[status];

  return (
    <Link
      href={`/product/${product}`}
      className={`group flex flex-col rounded-xl bg-surface border border-line border-t-4 ${s.top} p-5 shadow-sm hover:shadow-md transition-shadow`}
    >
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-lg bg-navy-soft text-navy grid place-items-center">
          <ProductIcon name={PRODUCTS[product].icon} className="w-5 h-5" />
        </span>
        <div className="min-w-0">
          <h3 className="font-semibold text-lg leading-tight">{name}</h3>
          <div className={`text-xs mt-0.5 ${stale ? "text-warn font-medium" : "text-muted"}`}>
            {stale ? t.noTradesSince : t.tradesOn} {fmtDate(row.week, lang)}
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        {stale ? <StaleBadge /> : <StatusBadge status={status} />}
        {isDemo(product) && (
          <span className="rounded-md border border-dashed border-muted px-2 py-0.5 text-xs font-medium text-muted">{t.demoBadge}</span>
        )}
      </div>

      <div className="mt-4">
        {stale ? <div className="h-2.5 rounded-full bg-page border border-line" /> : <PriceSplitBar index={row.art_index} compact />}
      </div>

      <div className="mt-4 pt-4 border-t border-line flex items-end justify-between gap-2 text-sm">
        <div>
          <div className="text-muted">{stale ? t.price : t.nowPrice}</div>
          <div className="font-semibold num">
            {fmtMln(row.price, t)} <span className="font-normal text-muted">{t.sum}/{t.tonUnit}</span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-muted">{t.normUpTo}</div>
          <div className="font-semibold num">{fmtMln(row.high, t)}</div>
        </div>
      </div>

      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-navy">
        {t.more} <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
