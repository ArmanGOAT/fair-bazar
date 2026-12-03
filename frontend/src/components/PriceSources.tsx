"use client";

import type { Breakdown, ProductId } from "@/lib/types";
import { fmtMln, useLang } from "@/lib/i18n";
import { EXCHANGE_SOURCE, FX_SOURCE, WORLD_SOURCE } from "@/lib/sources";
import { Info } from "./Icons";

/** Откуда взялась каждая часть цены: источник, исходная величина и её перевод в сумы за тонну. */
export function PriceSources({ product, data }: { product: ProductId; data: Breakdown | null }) {
  const { lang, t } = useLang();
  const world = WORLD_SOURCE[product];
  const pick = (s: { ru: string; uz: string }) => (lang === "ru" ? s.ru : s.uz);
  const step = (key: string) => data?.steps.find((s) => s.key === key)?.value ?? null;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const usd = (x: number) => `$${Math.round(x).toLocaleString("ru-RU").replace(/\s/g, " ")}`;

  const rows: { label: string; source: string; url?: string; figures: string | null; estimate?: boolean }[] = [];
  if (data) {
    const i = data.inputs;
    rows.push({ label: t.srcExchange, source: pick(EXCHANGE_SOURCE), url: EXCHANGE_SOURCE.url, figures: `${fmtMln(data.price, t, 2)} ${t.perTon}` });
    if (world) {
      rows.push({
        label: t.srcWorld, source: pick(world), url: world.url,
        figures: `${usd(i.world_usd)} ${t.perTonShort} → ${fmtMln(step("world") ?? 0, t, 2)} ${t.perTon}`,
      });
    }
    rows.push({ label: t.srcFx, source: pick(FX_SOURCE), url: FX_SOURCE.url, figures: `${Math.round(i.usd_uzs).toLocaleString("ru-RU").replace(/\s/g, " ")} ${t.sum} ${t.fxPer}` });
    rows.push({
      label: t.srcTransport, source: t.srcTransportText, estimate: true,
      figures: `${usd(i.transport_usd)} ${t.perTonShort} → ${fmtMln(step("transport") ?? 0, t, 2)} ${t.perTon}`,
    });
    rows.push({
      label: t.srcTax, source: t.srcTaxText, estimate: true,
      figures: `${t.taxFigures(pct(i.vat), pct(i.duty))} → ${fmtMln(step("taxes") ?? 0, t, 2)} ${t.perTon}`,
    });
  } else {
    rows.push({ label: t.srcExchange, source: pick(EXCHANGE_SOURCE), url: EXCHANGE_SOURCE.url, figures: null });
    if (world) rows.push({ label: t.srcWorld, source: pick(world), url: world.url, figures: null });
    rows.push({ label: t.srcFx, source: pick(FX_SOURCE), url: FX_SOURCE.url, figures: null });
    rows.push({ label: t.srcTransport, source: t.srcTransportText, estimate: true, figures: null });
    rows.push({ label: t.srcTax, source: t.srcTaxText, estimate: true, figures: null });
  }

  return (
    <div>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.label} className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4 text-sm">
            <span className="font-semibold text-ink">{r.label}</span>
            <div className="min-w-0">
              {r.figures ? (
                <div className="num font-semibold text-ink">{r.figures}</div>
              ) : null}
              <div className="text-muted">
                {r.source}
                {r.estimate && (
                  <span className="ml-2 rounded bg-warn-soft px-1.5 py-0.5 text-xs font-medium text-warn">{t.srcEstimate}</span>
                )}
                {r.url && (
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="ml-2 font-medium text-navy underline-offset-4 hover:underline">
                    {t.srcOpen}
                  </a>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {!data && <p className="mt-2 text-sm text-muted">{t.srcNoNumbers}</p>}
      <p className="mt-3 flex gap-2 text-xs text-muted">
        <Info className="h-4 w-4 shrink-0" /> {t.srcNote}
      </p>
    </div>
  );
}
