"use client";

import { useLang } from "@/lib/i18n";
import { HomeLink, StatePage } from "@/components/StatePage";

export default function NotFound() {
  const { t } = useLang();
  return (
    <StatePage title={t.notFoundTitle} text={t.notFoundText}>
      <HomeLink label={t.backHome} />
    </StatePage>
  );
}
