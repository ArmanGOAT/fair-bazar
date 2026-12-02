"use client";

import { useEffect, useState } from "react";
import type { Timeline } from "@/lib/types";
import type { Status } from "@/lib/products";
import { fmtDate, fmtMln, useLang } from "@/lib/i18n";
import { STATUS_STYLE, TrafficLight } from "@/components/Status";

const W = 640;
const H = 220;
const PAD = { l: 12, r: 12, t: 28, b: 16 };
const DAY = 86_400_000;
const ms = (iso: string) => new Date(iso + "T00:00:00Z").getTime();

export function TimeMachine({ data }: { data: Timeline | null }) {
  const { lang, t } = useLang();
  const weeks = data?.weeks ?? [];
  const last = weeks.length - 1;
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setI((v) => {
        if (v >= last) {
          setPlaying(false);
          return v;
        }
        return v + 1;
      });
    }, 700);
    return () => clearInterval(id);
  }, [playing, last]);

  if (!data || weeks.length < 2) return null;

  const cur = weeks[Math.min(i, last)];
  const status: Status = cur.alert || cur.art_index >= 0.05 ? "red" : cur.early_signal || cur.art_index >= 0.03 ? "yellow" : "green";
  const s = STATUS_STYLE[status];
  const statusLabel = { green: t.tmGreen, yellow: t.tmYellow, red: t.tmRed }[status];
  const pct = Math.round(cur.art_index * 100);

  // График
  const t0 = ms(weeks[0].week);
  const t1 = ms(weeks[last].week);
  const x = (iso: string) => PAD.l + ((Math.min(Math.max(ms(iso), t0), t1) - t0) / (t1 - t0)) * (W - PAD.l - PAD.r);
  const lo = Math.min(...weeks.map((w) => w.price)) - 400_000;
  const hi = Math.max(...weeks.map((w) => Math.max(w.price, w.high))) + 400_000;
  const y = (v: number) => PAD.t + (1 - (Math.min(Math.max(v, lo), hi) - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const base = H - PAD.b;
  const bandPath =
    weeks.map((w, k) => `${k ? "L" : "M"}${x(w.week).toFixed(1)},${y(w.high).toFixed(1)}`).join(" ") +
    ` L${x(weeks[last].week).toFixed(1)},${base} L${x(weeks[0].week).toFixed(1)},${base} Z`;
  const line = (arr: typeof weeks) => arr.map((w, k) => `${k ? "L" : "M"}${x(w.week).toFixed(1)},${y(w.price).toFixed(1)}`).join(" ");
  const cx = x(cur.week);
  const cy = y(cur.price);

  // Сигнал и регулятор
  const signal = data.first_signal;
  const reached = signal ? cur.week >= signal : false;
  const firstAction = data.regulator_actions.map((a) => a.date).filter((d) => !signal || d >= signal).sort()[0];
  const weeksBefore = signal && firstAction ? Math.round((ms(firstAction) - ms(signal)) / (7 * DAY)) : null;

  return (
    <section className="rounded-xl border border-line bg-surface p-5 sm:p-6" aria-labelledby="tm-title">
      <h2 id="tm-title" className="text-xl sm:text-2xl font-bold tracking-tight">{t.tmTitle}</h2>
      <p className="mt-2 max-w-3xl text-muted leading-relaxed">{t.tmLead}</p>

      <div className="mt-5 grid gap-5 md:grid-cols-[1fr_260px]">
        <div className="min-w-0">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={t.tmChartLabel}>
            <path d={bandPath} fill="#1e7b45" opacity="0.14" />
            <polyline fill="none" stroke="#1e7b45" strokeOpacity="0.55" strokeDasharray="4 4" strokeWidth="1.2"
              points={weeks.map((w) => `${x(w.week).toFixed(1)},${y(w.high).toFixed(1)}`).join(" ")} />
            <path d={line(weeks)} fill="none" stroke="#1f3a68" strokeOpacity="0.2" strokeWidth="2.4" />
            <path d={line(weeks.slice(0, i + 1))} fill="none" stroke="#1f3a68" strokeWidth="2.6" />
            {signal && (
              <g>
                <line x1={x(signal)} x2={x(signal)} y1={PAD.t - 6} y2={base} stroke="#b42318" strokeWidth="1.5" strokeDasharray="3 3" />
                <text x={x(signal)} y={12} fontSize="12" fontWeight="600" fill="#b42318" textAnchor="middle">{t.tmSignal}</text>
              </g>
            )}
            {data.regulator_actions.map((a) => (
              <g key={a.date}>
                <line x1={x(a.date)} x2={x(a.date)} y1={PAD.t - 6} y2={base} stroke="#1f3a68" strokeWidth="1.5" />
                <text x={x(a.date)} y={12} fontSize="12" fontWeight="600" fill="#1f3a68" textAnchor="end" dx="-4">{t.tmRegulator}</text>
              </g>
            ))}
            <circle cx={cx} cy={cy} r={5.5} fill={cur.price > cur.high ? "#b42318" : "#1f3a68"} stroke="#fff" strokeWidth="2" />
          </svg>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
            <span className="inline-flex items-center gap-2"><span className="w-5 h-0.5 bg-navy" /> {t.chartPrice}</span>
            <span className="inline-flex items-center gap-2"><span className="w-5 h-3 rounded-sm bg-ok/20" /> {t.chartNorm}</span>
          </div>
        </div>

        <div className={`rounded-lg border border-line border-l-[6px] ${s.left} p-4`} aria-live="polite">
          <div className="text-sm text-muted">{fmtDate(cur.week, lang)}</div>
          <div className="mt-2 flex items-center gap-3">
            <TrafficLight status={status} size="sm" />
            <span className={`font-semibold ${s.text}`}>{statusLabel}</span>
          </div>
          <dl className="mt-3 space-y-1 text-[15px] num">
            <div className="flex justify-between gap-2"><dt className="text-muted">{t.tmPriceNow}</dt><dd className="font-semibold">{fmtMln(cur.price, t, 2)}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted">{t.tmNormNow}</dt><dd>{t.tmNormUpTo} {fmtMln(cur.high, t, 2)}</dd></div>
          </dl>
          <p className="mt-3 text-sm">{pct > 0 ? t.of100(pct) : t.of100zero}</p>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button type="button" onClick={() => { if (!playing && i >= last) setI(0); setPlaying((p) => !p); }}
          className="shrink-0 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-dark min-w-28">
          {playing ? t.tmPause : t.tmPlay}
        </button>
        <label className="flex-1 min-w-0">
          <span className="sr-only">{t.tmSlider}</span>
          <input type="range" min={0} max={last} step={1} value={i}
            onChange={(e) => { setPlaying(false); setI(Number(e.target.value)); }}
            aria-valuetext={fmtDate(cur.week, lang)}
            className="w-full accent-navy" />
        </label>
      </div>

      <div className={`mt-4 rounded-lg p-4 text-[15px] font-medium ${reached ? "bg-bad-soft text-bad" : "bg-page text-muted"}`}>
        {reached && signal ? t.tmReached(fmtDate(signal, lang), weeksBefore) : t.tmNotYet}
      </div>
    </section>
  );
}
