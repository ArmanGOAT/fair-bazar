"use client";

import Link from "next/link";
import type { IndexRow, ProductId } from "@/lib/types";
import { PRODUCTS, statusOf } from "@/lib/products";
import { fmtMln, useLang } from "@/lib/i18n";
import { ArrowRight, ProductIcon } from "./Icons";
import { STATUS_STYLE, StatusBadge, TrafficLight } from "./Status";
import { PriceSplitBar } from "./PriceSplitBar";

export function TrafficCard({ product, row }: { product: ProductId; row: IndexRow }) {
  const { lang, t } = useLang();
  const status = statusOf(row);
  const s = STATUS_STYLE[status];
  const extra = Math.round(row.art_index * 100);
  const name = lang === "ru" ? PRODUCTS[product].ru : PRODUCTS[product].uz;

  return (
    <Link
      href={`/product/${product}`}
      className={`group flex flex-col rounded-xl bg-surface border border-line border-t-4 ${s.top} p-5 shadow-sm hover:shadow-md transition-shadow`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-lg bg-navy-soft text-navy grid place-items-center">
            <ProductIcon name={PRODUCTS[product].icon} className="w-5 h-5" />
          </span>
          <h3 className="font-semibold text-lg">{name}</h3>
        </div>
        <TrafficLight status={status} size="sm" />
      </div>

      <div className="mt-4">
        <StatusBadge status={status} />
      </div>

      <p className={`mt-3 text-[15px] leading-snug min-h-[2.75rem] ${extra > 0 ? "text-ink" : "text-muted"}`}>
        {extra > 0 ? t.of100(extra) : t.of100zero}
      </p>

      <div className="mt-4">
        <PriceSplitBar index={row.art_index} compact />
      </div>

      <div className="mt-4 pt-4 border-t border-line flex items-end justify-between gap-2 text-sm">
        <div>
          <div className="text-muted">{t.nowPrice}</div>
          <div className="font-semibold num">
            {fmtMln(row.price, t)} <span className="font-normal text-muted">{t.sum}/т</span>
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
