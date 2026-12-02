"use client";

import { useLang } from "@/lib/i18n";
import { Logo } from "./Icons";

export function Footer() {
  const { t } = useLang();
  return (
    <footer className="mt-16 bg-surface border-t border-line">
      <div className="mx-auto max-w-6xl px-4 py-8 grid gap-6 sm:grid-cols-[auto_1fr] items-start">
        <div className="flex items-center gap-3">
          <Logo className="w-8 h-8" />
          <span className="font-semibold">{t.siteName}</span>
        </div>
        <div className="text-sm text-muted space-y-1.5 sm:text-right">
          <p>{t.footerSources}</p>
          <p>{t.disclaimer}</p>
          <p className="text-xs">{t.footerDemo}</p>
        </div>
      </div>
    </footer>
  );
}
