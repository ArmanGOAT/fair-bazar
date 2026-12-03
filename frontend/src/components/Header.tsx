"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { Logo } from "./Icons";
import { TG_URL, TelegramIcon } from "./Telegram";

export function Header() {
  const { lang, setLang, t } = useLang();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const links = [
    { href: "/", label: t.navHome },
    { href: "/method", label: t.navMethod },
    { href: "/regulator", label: t.navRegulator },
  ];

  // Назад: на странице, открытой не с главной, — возврат в историю; иначе — на главную
  const goBack = () => {
    setOpen(false);
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur border-b border-line">
      <div className="mx-auto max-w-6xl h-20 px-4 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 sm:gap-3 min-w-0" onClick={() => setOpen(false)}>
          <Logo className="w-10 h-10 sm:w-12 sm:h-12 shrink-0" />
          <span
            className="font-extrabold text-lg sm:text-2xl leading-none tracking-tight text-ink truncate"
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

          {TG_URL && (
            <a
              href={TG_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.tgChannel}
              title={t.tgChannel}
              className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-black/5 hover:text-navy"
            >
              <TelegramIcon className="w-5 h-5" />
            </a>
          )}

          <div className="flex items-center rounded-md border border-line p-0.5 text-xs" role="group" aria-label="Язык / Til">
            {(["uz", "ru"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`w-10 sm:w-[6.5rem] py-1 rounded font-semibold text-center transition-colors ${
                  lang === l ? "bg-navy text-white" : "text-muted hover:text-ink"
                }`}
              >
                <span className="sm:hidden">{l === "uz" ? "UZ" : "RU"}</span>
                <span className="hidden sm:inline">{l === "uz" ? "Özbekça" : "Русский"}</span>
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

      {path !== "/" && (
        <div className="md:hidden border-t border-line px-4">
          <button
            type="button"
            onClick={goBack}
            className="flex h-11 items-center gap-1.5 text-sm font-semibold text-navy"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
            {t.back}
          </button>
        </div>
      )}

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
          {TG_URL && (
            <a
              href={TG_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-3 py-3 rounded-md text-base font-semibold text-navy hover:bg-black/5"
            >
              <TelegramIcon className="w-5 h-5" />
              {t.tgChannel}
            </a>
          )}
        </nav>
      )}
    </header>
  );
}
