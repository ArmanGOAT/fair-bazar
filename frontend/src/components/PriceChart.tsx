"use client";

import { useState, type ReactNode } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { IndexRow } from "@/lib/types";
import { fmtShortDate, useLang } from "@/lib/i18n";
import { Segmented } from "./ui";

// Быстрые периоды: последние N недель или вся история. Любой другой — двумя датами справа.
const PRESETS = ["26", "52", "156", "all"] as const;
type Preset = (typeof PRESETS)[number];

type Point = { week: string; price: number; band: [number, number]; high: number; over: boolean };

/** Общая ось дат для графиков под ценой (кабинет регулятора): то же окно, те же подписи, те же отступы. */
export type ChartAxis = { start: number; end: number; ticks: string[]; tickFmt: (iso: string) => string };
/** Ширина оси Y и отступы — общие, чтобы недели графиков под ценой стояли ровно под неделями цены. */
export const CHART_MARGIN = { top: 8, right: 12, bottom: 0, left: 0 };
export const Y_WIDTH = 36;

export function PriceChart({
  rows,
  selected,
  onSelect,
  below,
  hideNote,
}: {
  rows: IndexRow[];
  selected?: string | null;
  onSelect?: (week: string) => void;
  /** Дополнительные графики под ценой на той же оси дат. */
  below?: (axis: ChartAxis) => ReactNode;
  /** Без пояснения под графиком (кабинет регулятора). */
  hideNote?: boolean;
}) {
  const { lang, t } = useLang();
  const n = rows.length;
  const startFor = (p: Preset) => (p === "all" ? 0 : Math.max(0, n - Number(p)));
  // Видимое окно графика: индексы первой и последней недели. По умолчанию — последний год.
  const [range, setRange] = useState(() => ({ start: startFor("52"), end: n - 1 }));
  const start = Math.min(range.start, Math.max(0, n - 1));
  const end = Math.min(range.end, n - 1);
  const preset = PRESETS.find((p) => end === n - 1 && start === startFor(p)) ?? null;
  const presets = PRESETS.filter((p) => p === "all" || n > Number(p));
  const pick = (p: Preset) => setRange({ start: startFor(p), end: n - 1 });
  // Ручной выбор: дата превращается в ближайшую неделю внутри истории; «с» не может оказаться позже «по»
  const day = (i: number) => rows[i].week.slice(0, 10);
  const [outOfRange, setOutOfRange] = useState(false);
  const rangeText = n ? t.rangeAvail(fmtShortDate(rows[0].week), fmtShortDate(rows[n - 1].week)) : "";
  const setFrom = (iso: string) => {
    if (!iso) return;
    const i = rows.findIndex((r) => r.week.slice(0, 10) >= iso);
    setRange({ start: Math.min(i === -1 ? n - 1 : i, end), end });
  };
  const setTo = (iso: string) => {
    if (!iso) return;
    let i = n - 1;
    while (i > 0 && rows[i].week.slice(0, 10) > iso) i--;
    setRange({ start, end: Math.max(i, start) });
  };
  const data: Point[] = rows.map((r) => ({
    week: r.week,
    price: r.price / 1e6,
    band: [r.low / 1e6, r.high / 1e6],
    high: r.high / 1e6,
    over: r.price > r.high,
  }));

  const months = lang === "ru"
    ? ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"]
    : ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];
  const tickFmt = (iso: string) => {
    const [y, m] = iso.split("-");
    return `${months[Number(m) - 1]} ${y.slice(2)}`;
  };
  // Подписи оси — начала месяцев в видимом окне, не больше ~7 штук при любой длине периода
  const visible = data.slice(start, end + 1);
  const firstOfMonth = visible.filter((d, i) => i === 0 || d.week.slice(5, 7) !== visible[i - 1].week.slice(5, 7)).map((d) => d.week);
  const step = Math.max(1, Math.ceil(firstOfMonth.length / 7));
  const ticks = firstOfMonth.filter((_, i) => i % step === 0);
  // Ось Y — по цене и верху нормы видимого окна, с запасом. Низ нормы бывает далеко внизу (особенно у модели):
  // если тянуть ось до него, линия цены сплющивается. Полосу нормы обрезаем краем графика (allowDataOverflow).
  const ys = visible.flatMap((d) => [d.price, d.high]).filter((v) => Number.isFinite(v));
  const yLo = ys.length ? Math.min(...ys) : 0;
  const yHi = ys.length ? Math.max(...ys) : 1;
  const pad = Math.max((yHi - yLo) * 0.12, yHi * 0.02);
  const yDomain: [number, number] = [Math.max(0, yLo - pad), yHi + pad];
  const yDigits = yDomain[1] - yDomain[0] < 4 ? 1 : 0;

  return (
    <div>
      {n > 1 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-7">
          {presets.length > 1 && (
            <Segmented<Preset | "">
              label={t.periodLabel}
              value={preset ?? ""}
              onChange={(p) => p && pick(p)}
              options={presets.map((p) => ({ value: p, label: t.periods[p] }))}
            />
          )}
          {/* Свой период: две даты в границах истории; клик по полю открывает календарь */}
          <div className="relative flex flex-col gap-1 max-sm:w-full">
            <div
              role="group"
              aria-label={t.customRange}
              className={`inline-flex items-center gap-1 rounded-lg border bg-page p-0.5 text-sm transition-colors ${
                preset ? "border-line" : "border-navy/50 ring-2 ring-navy/10"
              }`}
            >
              <DateField label={t.rangeFrom} value={day(start)} min={day(0)} max={day(end)} onPick={setFrom} onBad={setOutOfRange} />
              <span className="px-0.5 text-muted" aria-hidden>—</span>
              <DateField label={t.rangeTo} value={day(end)} min={day(start)} max={day(n - 1)} onPick={setTo} onBad={setOutOfRange} />
            </div>
            {/* Границы истории — приписка под датами, на ряд не влияет: календарь гасит дни за ними, текст краснеет при вводе вне границ */}
            <span className={`text-xs num whitespace-nowrap transition-colors sm:absolute sm:right-0 sm:top-full sm:mt-1 ${outOfRange ? "text-bad font-medium" : "text-muted"}`}>{rangeText}</span>
          </div>
        </div>
      )}
      <div className="h-72 sm:h-80 -ml-2 cursor-pointer">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={visible}
            margin={CHART_MARGIN}
            onClick={(state) => {
              if (state?.activeLabel != null) onSelect?.(String(state.activeLabel));
            }}
          >
            <CartesianGrid stroke="#e6ebf1" vertical={false} />
            <XAxis dataKey="week" ticks={ticks} tickFormatter={tickFmt} tick={{ fontSize: 12, fill: "#5b6678" }}
              tickLine={false} axisLine={{ stroke: "#dde3ea" }} />
            <YAxis type="number" domain={yDomain} allowDataOverflow tickFormatter={(v: number) => v.toFixed(yDigits).replace(".", ",")}
              tick={{ fontSize: 12, fill: "#5b6678" }} tickLine={false} axisLine={false} width={Y_WIDTH}
              label={{ value: `${t.mln} ${t.sum}/${t.tonUnit}`, angle: -90, position: "insideLeft", offset: 10, fontSize: 11, fill: "#5b6678" }} />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as Point;
                return (
                  <div className="rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-md">
                    <div className="text-muted mb-1">{fmtShortDate(p.week)}</div>
                    <div className="num">
                      {t.chartPrice}: <b className={p.over ? "text-bad" : ""}>{p.price.toFixed(2).replace(".", ",")}</b>
                    </div>
                    <div className="num text-ok">
                      {t.chartNorm}: {p.band[0].toFixed(2).replace(".", ",")} – {p.band[1].toFixed(2).replace(".", ",")}
                    </div>
                  </div>
                );
              }}
            />
            <Area dataKey="band" stroke="none" fill="#1e7b45" fillOpacity={0.16} isAnimationActive={false} />
            <Line dataKey="high" stroke="#1e7b45" strokeOpacity={0.55} strokeDasharray="4 4" dot={false} strokeWidth={1.2} isAnimationActive={false} />
            <Line
              dataKey="price"
              stroke="#1f3a68"
              strokeWidth={2.4}
              isAnimationActive={false}
              dot={(props: { cx?: number; cy?: number; payload?: Point; index?: number }) => {
                const { cx, cy, payload, index } = props;
                if (!payload?.over || cx == null || cy == null) return <g key={index} />;
                return <circle key={index} cx={cx} cy={cy} r={3.5} fill="#b42318" stroke="#fff" strokeWidth={1.5} />;
              }}
              activeDot={{ r: 5 }}
            />
            {selected && <ReferenceLine x={selected} stroke="#1f3a68" strokeDasharray="3 3" strokeOpacity={0.6} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
        <span className="inline-flex items-center gap-2"><span className="w-5 h-0.5 bg-navy" /> {t.chartPrice}</span>
        <span className="inline-flex items-center gap-2"><span className="w-5 h-3 rounded-sm bg-ok/20" /> {t.chartNorm}</span>
        <span className="inline-flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-bad" /> {t.red}</span>
      </div>
      {!hideNote && <p className="mt-2 text-xs text-muted">{t.chartNote} {t.pickHint}.</p>}
      {below?.({ start, end, ticks, tickFmt })}
    </div>
  );
}

// Поле даты, которое не выпускает за границы истории. Календарь браузера сам гасит недоступные дни (min/max);
// при ручном вводе черновик вне границ подсвечивается и не применяется, а при уходе с поля возвращается прежняя дата.
function DateField({ label, value, min, max, onPick, onBad }: {
  label: string; value: string; min: string; max: string; onPick: (iso: string) => void; onBad: (bad: boolean) => void;
}) {
  const [draft, setDraftState] = useState<string | null>(null);
  const setDraft = (v: string | null) => {
    setDraftState(v);
    onBad(v != null);
  };
  const bad = draft != null;
  return (
    <input
      type="date"
      aria-label={label}
      aria-invalid={bad}
      value={draft ?? value}
      min={min}
      max={max}
      onChange={(e) => {
        const v = e.target.value;
        if (v && v >= min && v <= max) {
          setDraft(null);
          onPick(v);
        } else setDraft(v);
      }}
      onBlur={() => setDraft(null)}
      onClick={(e) => {
        try {
          e.currentTarget.showPicker();
        } catch {
          /* старые браузеры: календарь открывается своим значком */
        }
      }}
      className={`num min-w-0 flex-1 sm:w-[8.5rem] sm:flex-none cursor-pointer rounded-md bg-surface px-2 py-1 text-ink shadow-sm outline-none transition-colors hover:bg-navy/5 focus-visible:ring-2 ${
        bad ? "ring-2 ring-bad/50 text-bad" : "focus-visible:ring-navy/30"
      }`}
    />
  );
}
