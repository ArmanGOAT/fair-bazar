"use client";

import Link from "next/link";
import type { IndexRow, ProductId } from "@/lib/types";
import { isDemo, isStale, PRODUCTS, statusOf } from "@/lib/products";
import { fmtDate, fmtMln, useLang } from "@/lib/i18n";
import { ArrowRight, ProductIcon } from "./Icons";
import { STALE_STYLE, STATUS_STYLE, StaleBadge, StatusBadge } from "./Status";
import { PriceSplitBar } from "./PriceSplitBar";

/** Компактная строка товара для вида «Список»: много товаров на одном экране, удобно на телефоне. */
export function ProductRow({ product, row, latestWeek }: { product: ProductId; row: IndexRow; latestWeek: string }) {
  const { lang, t } = useLang();
  const status = statusOf(row);
  const stale = isStale(row, latestWeek);
  const s = stale ? STALE_STYLE : STATUS_STYLE[status];
  const name = lang === "ru" ? PRODUCTS[product].ru : PRODUCTS[product].uz;

  return (
    <Link
      href={`/product/${product}`}
      className={`group grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 border-l-4 ${s.left} px-4 py-3 transition-colors hover:bg-page
        sm:grid-cols-[auto_minmax(0,1.6fr)_auto_minmax(0,1fr)_7rem_6rem_auto] sm:gap-x-4`}
    >
      <span className="w-9 h-9 rounded-lg bg-navy-soft text-navy grid place-items-center">
        <ProductIcon name={PRODUCTS[product].icon} className="w-4.5 h-4.5" />
      </span>
      <div className="min-w-0">
        <div className="font-semibold leading-tight truncate">{name}</div>
        <div className={`text-xs mt-0.5 ${stale ? "text-warn" : "text-muted"}`}>
          {stale ? t.noTradesSince : t.tradesOn} {fmtDate(row.week, lang)}
        </div>
      </div>
      <div className="flex items-center gap-2 justify-self-end sm:justify-self-start">
        {stale ? <StaleBadge /> : <StatusBadge status={status} />}
        {isDemo(product) && (
          <span className="hidden sm:inline rounded-md border border-dashed border-muted px-2 py-0.5 text-xs font-medium text-muted">{t.demoBadge}</span>
        )}
      </div>
      <div className="hidden sm:block">
        {stale ? <div className="h-2.5 rounded-full bg-page border border-line" /> : <PriceSplitBar index={row.art_index} compact />}
      </div>
      {/* На телефоне цена и норма — второй строкой под названием */}
      <div className="col-start-2 col-span-2 flex justify-between text-sm sm:col-auto sm:col-span-1 sm:block sm:text-right">
        <span className="text-muted sm:hidden">{stale ? t.price : t.nowPrice}</span>
        <span className="font-semibold num">{fmtMln(row.price, t)}</span>
      </div>
      <div className="hidden sm:block text-right text-sm text-muted num">
        {t.normUpTo} <b className="text-ink">{fmtMln(row.high, t)}</b>
      </div>
      <ArrowRight className="hidden sm:block w-4 h-4 text-navy transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
