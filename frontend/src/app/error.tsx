"use client";

import { useLang } from "@/lib/i18n";
import { HomeLink, StatePage } from "@/components/StatePage";
import { Button } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useLang();
  return (
    <StatePage title={t.errorTitle} text={t.errorText}>
      <Button onClick={reset}>{t.retry}</Button>
      <HomeLink label={t.backHome} />
    </StatePage>
  );
}
