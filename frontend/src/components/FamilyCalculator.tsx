"use client";

import { useState } from "react";
import type { IndexRow, ProductId } from "@/lib/types";
import { fmtSum, useLang } from "@/lib/i18n";
import { STATUS_STYLE } from "@/components/Status";
import { statusOf } from "@/lib/products";

// сколько кг товара в одной единице ползунка, максимум и значение по умолчанию
const CFG: Record<ProductId, { kg: number; max: number; def: number }> = {
  propane: { kg: 21, max: 10, def: 2 },
  ai92: { kg: 0.745, max: 300, def: 60 },
  flour: { kg: 1, max: 100, def: 20 },
};

export function FamilyCalculator({ product, row }: { product: ProductId; row: IndexRow }) {
  const { lang, t } = useLang();
  const cfg = CFG[product];
  const [qty, setQty] = useState(cfg.def);
  const label = { propane: t.calcPropane, ai92: t.calcAi92, flour: t.calcFlour }[product];
  const note = { propane: t.calcNotePropane, ai92: t.calcNoteAi92, flour: t.calcNoteFlour }[product];
  const s = STATUS_STYLE[statusOf(row)];

  const base = qty * cfg.kg * (row.price / 1000) * row.art_index;
  const round = (x: number) => Math.round(x / 1000) * 1000;
  const lo = round(base * 0.5);
  const hi = round(base);

  return (
    <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{t.calcTitle}</h2>
      <label className="mt-4 block">
        <span className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-medium">{label}</span>
          <b className="num text-lg">{qty}</b>
        </span>
        <input type="range" min={0} max={cfg.max} step={1} value={qty}
          onChange={(e) => setQty(Number(e.target.value))} className="mt-2 w-full accent-navy" />
      </label>
      {row.art_index > 0 ? (
        <div className={`mt-3 text-3xl font-bold num ${s.text}`}>
          {fmtSum(lo, lang)}–{fmtSum(hi, lang)} <span className="text-lg font-semibold">{t.sum}</span>
          <span className="block text-sm font-normal text-muted">{t.calcPerMonth}</span>
        </div>
      ) : (
        <div className="mt-3 text-xl font-bold text-ok">{t.calcNone}</div>
      )}
      <p className="mt-3 text-xs text-muted">{note}</p>
    </section>
  );
}
