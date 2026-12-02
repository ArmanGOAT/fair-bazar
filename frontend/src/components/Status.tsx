"use client";

import type { Status } from "@/lib/products";
import { useLang } from "@/lib/i18n";

export const STATUS_STYLE: Record<Status, { text: string; bg: string; dot: string; border: string; top: string; left: string }> = {
  green: { text: "text-ok", bg: "bg-ok-soft", dot: "bg-ok", border: "border-ok", top: "border-t-ok", left: "border-l-ok" },
  yellow: { text: "text-warn", bg: "bg-warn-soft", dot: "bg-warn", border: "border-warn", top: "border-t-warn", left: "border-l-warn" },
  red: { text: "text-bad", bg: "bg-bad-soft", dot: "bg-bad", border: "border-bad", top: "border-t-bad", left: "border-l-bad" },
};

/** Светофор из трёх ламп: горит одна. */
export function TrafficLight({ status, size = "md" }: { status: Status; size?: "sm" | "md" }) {
  const d = size === "sm" ? "w-2.5 h-2.5" : "w-3.5 h-3.5";
  const order: Status[] = ["red", "yellow", "green"];
  return (
    <div className="inline-flex flex-col gap-1 rounded-full bg-ink/90 p-1.5" aria-hidden>
      {order.map((s) => (
        <span key={s} className={`${d} rounded-full ${s === status ? STATUS_STYLE[s].dot : "bg-white/15"}`} />
      ))}
    </div>
  );
}

export function StatusBadge({ status, short = false }: { status: Status; short?: boolean }) {
  const { t } = useLang();
  const label = short
    ? { green: t.greenShort, yellow: t.yellowShort, red: t.redShort }[status]
    : { green: t.green, yellow: t.yellow, red: t.red }[status];
  const s = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${s.bg} ${s.text}`}>
      <span className={`w-2 h-2 rounded-full ${s.dot}`} />
      {label}
    </span>
  );
}
