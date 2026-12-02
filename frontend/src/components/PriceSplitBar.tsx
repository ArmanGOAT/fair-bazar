"use client";

import { useLang } from "@/lib/i18n";

/** Полоска «из 100 сумов»: зелёная часть — объясняется рынком, красная — лишнее. */
export function PriceSplitBar({ index, compact = false }: { index: number; compact?: boolean }) {
  const { t } = useLang();
  const extra = Math.round(index * 100);
  const ok = 100 - extra;
  return (
    <div>
      <div className={`flex w-full overflow-hidden rounded-md ${compact ? "h-2.5" : "h-9"}`} role="img"
        aria-label={`${ok} — ${t.splitOk}, ${extra} — ${t.splitExtra}`}>
        <div className="bg-ok flex items-center px-3 text-white text-sm font-semibold num" style={{ width: `${ok}%` }}>
          {!compact && ok}
        </div>
        {extra > 0 && (
          <div
            className="flex items-center justify-center text-white text-sm font-semibold num border-l-2 border-white"
            style={{
              width: `${Math.max(extra, compact ? 2 : 6)}%`,
              background: "repeating-linear-gradient(135deg, var(--color-bad) 0 6px, #c8382c 6px 12px)",
            }}
          >
            {!compact && extra}
          </div>
        )}
      </div>
      {!compact && (
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm bg-ok" /> <b className="text-ink num">{ok}</b> {t.splitOk}
          </span>
          {extra > 0 && (
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm bg-bad" /> <b className="text-ink num">{extra}</b> {t.splitExtra}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
