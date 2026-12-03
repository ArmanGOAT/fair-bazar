"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { Logo } from "./Icons";

export function Header() {
  const { lang, setLang, t } = useLang();
  const path = usePathname();
  const [open, setOpen] = useState(false);

  const links = [
    { href: "/", label: t.navHome },
    { href: "/method", label: t.navMethod },
    { href: "/regulator", label: t.navRegulator },
  ];

  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur border-b border-line">
      <div className="mx-auto max-w-6xl h-20 px-4 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 min-w-0" onClick={() => setOpen(false)}>
          <Logo className="w-12 h-12 shrink-0" />
          <span
            className="font-extrabold text-2xl sm:text-[28px] leading-none tracking-tight text-ink truncate"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {t.siteName}
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-6">
          <nav aria-label="Основное меню" className="hidden md:flex items-center gap-1">
            {links.map((l) => {
              const active = isActive(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`px-3 py-2 rounded-md text-sm whitespace-nowrap transition-colors ${
                    active ? "bg-navy/10 text-navy font-semibold" : "text-muted hover:text-ink hover:bg-black/5"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center rounded-md border border-line p-0.5 text-xs" role="group" aria-label="Язык / Til">
            {(["uz", "ru"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`px-2.5 py-1 rounded transition-colors ${
                  lang === l ? "bg-navy text-white font-semibold" : "text-muted hover:text-ink"
                }`}
              >
                {l === "uz" ? "Özbekça" : "Русский"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Закрыть меню" : "Открыть меню"}
            className="md:hidden p-2 rounded-md text-ink hover:bg-black/5"
          >
            {open ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-menu" aria-label="Мобильное меню" className="md:hidden border-t border-line bg-surface px-4 py-2">
          {links.map((l) => {
            const active = isActive(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={`block px-3 py-3 rounded-md text-base ${
                  active ? "bg-navy/10 text-navy font-semibold" : "text-ink hover:bg-black/5"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
