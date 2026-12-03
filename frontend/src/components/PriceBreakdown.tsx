"use client";

import type { Breakdown } from "@/lib/types";
import { useLang } from "@/lib/i18n";

const mln = (value: number) => (value / 1e6).toFixed(2).replace(".", ",").replace("-", "−");

/** «Водопад» цены: шаги от мировой цены до цены на бирже. Одна шкала для всех полос = max(цена, верх нормы). */
export function PriceBreakdown({ data }: { data: Breakdown }) {
  const { t } = useLang();
  const scale = Math.max(data.price, data.high);
  const labels = {
    world: t.bdWorld, transport: t.bdTransport, taxes: t.bdTaxes, market: t.bdMarket, band: t.bdBand, unexplained: t.bdUnexplained,
  };
  // Строки: шаги и промежуточные итоги после налогов, после наценки и после непонятной части
  const rows: { label: string; value: number; kind: "step" | "total" | "bad" }[] = [];
  for (const step of data.steps) {
    rows.push({ label: labels[step.key], value: step.value, kind: step.key === "unexplained" ? "bad" : "step" });
    if (step.key === "taxes") rows.push({ label: t.bdImport, value: data.parity, kind: "total" });
    if (step.key === "market") rows.push({ label: t.bdMid, value: data.mid, kind: "total" });
    if (step.key === "band") rows.push({ label: t.bdHigh, value: data.high, kind: "total" });
  }
  rows.push({ label: t.bdPrice, value: data.price, kind: "total" });

  return (
    <div>
      <ul className="space-y-1.5">
        {rows.map((r, i) => {
          const width = Math.min(100, (Math.abs(r.value) / scale) * 100);
          const color = r.kind === "bad" ? "bg-bad" : r.kind === "total" ? "bg-navy" : "bg-line";
          return (
            <li key={i} className={`grid grid-cols-[minmax(0,9rem)_1fr_5.5rem] sm:grid-cols-[13rem_1fr_6.5rem] items-center gap-3 text-sm
              ${r.kind === "total" ? "font-semibold border-t border-line pt-1.5" : ""} ${r.kind === "bad" ? "rounded-md bg-bad-soft px-2 py-1 text-bad font-semibold" : ""}`}>
              <span>{r.label}</span>
              <span className="h-4 rounded-sm bg-page overflow-hidden">
                <span className={`block h-full rounded-sm ${color}`} style={{ width: `${width}%`, minWidth: r.value ? 2 : 0 }} />
              </span>
              <span className="num text-right">
                {r.kind === "step" && r.value < 0 ? "" : r.kind === "step" ? "+" : ""}{mln(r.value)}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 text-xs text-muted">{t.bdUnit}</div>
      <p className="mt-3 text-sm text-muted">{t.bdCaption}</p>
      {data.price_below_norm && <p className="mt-2 text-sm font-medium text-ok">{t.bdBelow}</p>}
    </div>
  );
}
