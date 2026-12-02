"use client";

import { fmtDate, useLang } from "@/lib/i18n";

/** Если API выключен, сайт работает на снимке реальных данных — показываем его дату. */
export function SourceBadge({ source }: { source: string }) {
  const { lang, t } = useLang();
  if (source === "api") return null;
  return (
    <span className="inline-flex items-center rounded border border-line bg-page px-2 py-0.5 text-xs font-medium text-muted">
      {t.snapshotFrom} {fmtDate(source, lang)}
    </span>
  );
}
