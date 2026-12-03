"use client";

import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { IndexRow } from "@/lib/types";
import { fmtShortDate, useLang } from "@/lib/i18n";

type Point = { week: string; price: number; band: [number, number]; high: number; over: boolean };

export function PriceChart({
  rows,
  selected,
  onSelect,
}: {
  rows: IndexRow[];
  selected?: string | null;
  onSelect?: (week: string) => void;
}) {
  const { lang, t } = useLang();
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
  const firstOfMonth = data.filter((d, i) => i === 0 || d.week.slice(5, 7) !== data[i - 1].week.slice(5, 7)).map((d) => d.week);
  const ticks = firstOfMonth.filter((_, i) => i % 2 === 0);

  return (
    <div>
      <div className="h-72 sm:h-80 -ml-2 cursor-pointer">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
            onClick={(state) => {
              if (state?.activeLabel != null) onSelect?.(String(state.activeLabel));
            }}
          >
            <CartesianGrid stroke="#e6ebf1" vertical={false} />
            <XAxis dataKey="week" ticks={ticks} tickFormatter={tickFmt} tick={{ fontSize: 12, fill: "#5b6678" }}
              tickLine={false} axisLine={{ stroke: "#dde3ea" }} />
            <YAxis domain={["dataMin - 0.5", "dataMax + 0.5"]} tickFormatter={(v: number) => v.toFixed(0)}
              tick={{ fontSize: 12, fill: "#5b6678" }} tickLine={false} axisLine={false} width={36}
              label={{ value: `${t.mln} ${t.sum}/т`, angle: -90, position: "insideLeft", offset: 10, fontSize: 11, fill: "#5b6678" }} />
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
      <p className="mt-2 text-xs text-muted">{t.chartNote} {t.pickHint}.</p>
    </div>
  );
}
