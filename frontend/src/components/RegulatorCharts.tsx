"use client";

// Графики под ценой в кабинете регулятора: балл аномалии (Isolation Forest) и риск выйти за коридор.
// Та же ось дат, что у PriceChart (окно, подписи, отступы, ширина оси Y) — недели стоят ровно друг под другом.
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { IndexRow } from "@/lib/types";
import { fmtShortDate, useLang } from "@/lib/i18n";
import { CHART_MARGIN, Y_WIDTH, type ChartAxis } from "./PriceChart";

const AXIS_TICK = { fontSize: 12, fill: "#5b6678" };
const BAD = "#b42318";
const WARN = "#b54708";

type Props = { rows: IndexRow[]; axis: ChartAxis; selected?: string | null; onSelect?: (week: string) => void };

/** Неделя оценена детектором: есть сводка биржи. null / has_digest=false — «нет данных», а не 0. */
export const hasScore = (r: IndexRow) => r.has_digest !== false && r.anomaly_pctl != null;

function Frame({ title, legend, children }: { title: string; legend: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mt-6 border-t border-line pt-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="mt-2 h-36 sm:h-40 -ml-2 cursor-pointer">{children}</div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted">{legend}</div>
    </div>
  );
}

function xAxis(axis: ChartAxis) {
  return (
    <XAxis dataKey="week" ticks={axis.ticks} tickFormatter={axis.tickFmt} tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "#dde3ea" }} />
  );
}

type AnomalyPoint = { week: string; score: number | null; nodata: number; reason: string };

export function AnomalyChart({ rows, axis, selected, onSelect }: Props) {
  const { lang, t } = useLang();
  if (!rows.some(hasScore)) {
    return (
      <div className="mt-6 border-t border-line pt-4">
        <h3 className="text-sm font-semibold">{t.anomalyChart}</h3>
        <p className="mt-2 rounded-lg bg-page px-4 py-3 text-sm text-muted">{t.anomalyNever}</p>
      </div>
    );
  }
  const data: AnomalyPoint[] = rows.slice(axis.start, axis.end + 1).map((r) => ({
    week: r.week,
    score: hasScore(r) ? Math.round((r.anomaly_pctl as number) * 100) : null,
    nodata: hasScore(r) ? 0 : 100, // серая заливка недель без сводки
    reason: (lang === "ru" ? r.anomaly_reason : r.anomaly_reason_uz) || "",
  }));
  return (
    <Frame
      title={t.anomalyChart}
      legend={<>
        <span className="inline-flex items-center gap-2"><span className="w-5 h-0.5 bg-navy" /> {t.anomaly}</span>
        <span className="inline-flex items-center gap-2"><span className="w-5 border-t border-dashed border-bad" /> {t.anomalyThreshold}</span>
        <span className="inline-flex items-center gap-2"><span className="w-4 h-3 rounded-sm bg-[#9aa5b4]/30" /> {t.noDigestLegend}</span>
      </>}
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={CHART_MARGIN}
          onClick={(s) => { if (s?.activeLabel != null) onSelect?.(String(s.activeLabel)); }}>
          <CartesianGrid stroke="#e6ebf1" vertical={false} />
          {xAxis(axis)}
          <YAxis type="number" domain={[0, 100]} ticks={[0, 50, 100]} tick={AXIS_TICK} tickLine={false} axisLine={false} width={Y_WIDTH} />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as AnomalyPoint;
              return (
                <div className="max-w-xs rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-md">
                  <div className="text-muted mb-1">{fmtShortDate(p.week)}</div>
                  {p.score == null ? (
                    <div className="text-muted">{t.noDigest}</div>
                  ) : (
                    <div className="num">{t.anomaly}: <b className={p.score >= 95 ? "text-bad" : ""}>{p.score}</b> / 100</div>
                  )}
                  {p.reason && <div className="mt-1 text-bad">{p.reason}</div>}
                </div>
              );
            }}
          />
          {/* curveStep: заливка недели — от середины до середины соседних недель */}
          <Area dataKey="nodata" type="step" stroke="none" fill="#9aa5b4" fillOpacity={0.22} isAnimationActive={false} activeDot={false} />
          <ReferenceLine y={95} stroke={BAD} strokeDasharray="4 4" strokeOpacity={0.7} />
          <Line
            dataKey="score"
            stroke="#1f3a68"
            strokeWidth={1.6}
            connectNulls={false}
            isAnimationActive={false}
            dot={(props: { cx?: number; cy?: number; payload?: AnomalyPoint; index?: number }) => {
              const { cx, cy, payload, index } = props;
              if (cx == null || cy == null || payload?.score == null) return <g key={index} />;
              // Одиночные недели между пропусками без точки не видны — рисуем маленькую точку у каждой оценки
              const hot = payload.score >= 95;
              return <circle key={index} cx={cx} cy={cy} r={hot ? 3.5 : 1.8} fill={hot ? BAD : "#1f3a68"} stroke={hot ? "#fff" : "none"} strokeWidth={1.5} />;
            }}
          />
          {selected && <ReferenceLine x={selected} stroke="#1f3a68" strokeDasharray="3 3" strokeOpacity={0.6} />}
        </ComposedChart>
      </ResponsiveContainer>
    </Frame>
  );
}

type RiskPoint = { week: string; risk: number | null };

export function RiskChart({ rows, axis, selected, onSelect, note }: Props & { note?: string }) {
  const { t } = useLang();
  const data: RiskPoint[] = rows.slice(axis.start, axis.end + 1).map((r) => {
    const v = r.risk ?? null;
    return { week: r.week, risk: v == null || Number.isNaN(v) ? null : Math.round(v * 100) };
  });
  return (
    <Frame
      title={t.riskChart}
      legend={<>
        <span className="inline-flex items-center gap-2"><span className="w-5 border-t border-dashed border-warn" /> {t.riskReg}</span>
        <span className="inline-flex items-center gap-2"><span className="w-5 border-t border-dashed border-bad" /> {t.riskPublic}</span>
        {note && <span>{note}</span>}
      </>}
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={CHART_MARGIN}
          onClick={(s) => { if (s?.activeLabel != null) onSelect?.(String(s.activeLabel)); }}>
          <CartesianGrid stroke="#e6ebf1" vertical={false} />
          {xAxis(axis)}
          <YAxis type="number" domain={[0, 100]} ticks={[0, 50, 100]} tick={AXIS_TICK} tickLine={false} axisLine={false} width={Y_WIDTH} />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as RiskPoint;
              return (
                <div className="rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-md">
                  <div className="text-muted mb-1">{fmtShortDate(p.week)}</div>
                  <div className="num">
                    {t.probExit}:{" "}
                    {p.risk == null ? <span className="text-muted">{t.noDigest}</span> : <b className={p.risk >= 50 ? "text-bad" : ""}>{p.risk}%</b>}
                  </div>
                </div>
              );
            }}
          />
          <ReferenceLine y={50} stroke={WARN} strokeDasharray="4 4" strokeOpacity={0.8} />
          <ReferenceLine y={70} stroke={BAD} strokeDasharray="4 4" strokeOpacity={0.8} />
          <Line dataKey="risk" stroke="#1f3a68" strokeWidth={1.8} dot={false} connectNulls={false} isAnimationActive={false} activeDot={{ r: 4 }} />
          {selected && <ReferenceLine x={selected} stroke="#1f3a68" strokeDasharray="3 3" strokeOpacity={0.6} />}
        </ComposedChart>
      </ResponsiveContainer>
    </Frame>
  );
}
