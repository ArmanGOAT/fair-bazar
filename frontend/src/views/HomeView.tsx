"use client";

import Link from "next/link";
import type { IndexRow, ProductId, Timeline } from "@/lib/types";
import { fmtDate, useLang } from "@/lib/i18n";
import { statusOf } from "@/lib/products";
import { TrafficCard } from "@/components/TrafficCard";
import { ArrowRight, Info } from "@/components/Icons";
import { TimeMachine } from "@/components/TimeMachine";
import { DemoBadge } from "@/components/DemoBadge";

export function HomeView({ items, demo, timeline }: { items: { product: ProductId; row: IndexRow }[]; demo: boolean; timeline: Timeline | null }) {
  const { lang, t } = useLang();
  const week = items[0]?.row.week;
  const counts = { green: 0, yellow: 0, red: 0 };
  items.forEach((i) => counts[statusOf(i.row)]++);

  return (
    <>
      <section className="bg-surface border-b border-line">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            <span>
              {t.heroWeek} <b className="text-ink">{week && fmtDate(week, lang)}</b>
            </span>
            {demo && <DemoBadge />}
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
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 -mt-0 py-8">
        <div className="grid gap-5 md:grid-cols-3">
          {items.map((i) => (
            <TrafficCard key={i.product} product={i.product} row={i.row} />
          ))}
        </div>

        <div className="mt-6 flex gap-3 rounded-lg border border-line bg-surface p-4 text-sm text-muted">
          <Info className="w-5 h-5 shrink-0 text-navy" />
          <p>{t.disclaimer}</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-4">
        <TimeMachine data={timeline} />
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
