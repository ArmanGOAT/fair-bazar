"use client";

import { useLang } from "@/lib/i18n";

export function DemoBadge() {
  const { t } = useLang();
  return (
    <span className="inline-flex items-center rounded border border-warn/40 bg-warn-soft px-2 py-0.5 text-xs font-medium text-warn">
      {t.demo}
    </span>
  );
}
