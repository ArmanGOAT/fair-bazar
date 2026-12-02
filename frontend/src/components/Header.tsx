"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { PRODUCT_IDS, PRODUCTS } from "@/lib/products";
import { Logo } from "./Icons";

export function Header() {
  const { lang, setLang, t } = useLang();
  const path = usePathname();
  const navRef = useRef<HTMLDivElement>(null);

  // На телефоне меню прокручивается вбок: показываем активный пункт, даже если он в конце списка
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path]);

  const links = [
    { href: "/", label: t.navHome },
    ...PRODUCT_IDS.map((id) => ({
      href: `/product/${id}`,
      label: lang === "ru" ? PRODUCTS[id].shortRu : PRODUCTS[id].shortUz,
    })),
    { href: "/method", label: t.navMethod },
    { href: "/regulator", label: t.navRegulator },
  ];

  return (
    <header className="bg-surface border-b border-line">
      <div className="bg-navy-dark text-white/85 text-xs">
        <div className="mx-auto max-w-6xl px-4 h-8 flex items-center justify-between gap-4">
          <span className="truncate">{t.topbar}</span>
          <div className="flex items-center gap-1" role="group" aria-label="Язык / Til">
            {(["uz", "ru"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`px-2 py-0.5 rounded transition-colors ${
                  lang === l ? "bg-white text-navy-dark font-semibold" : "hover:bg-white/10"
                }`}
              >
                {l === "uz" ? "Ўзбекча" : "Русский"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-4 flex items-center gap-3">
        <Link href="/" className="flex items-center gap-3 min-w-0">
          <Logo className="w-10 h-10 shrink-0" />
          <div className="min-w-0">
            <div className="font-bold text-lg leading-tight tracking-tight text-ink">{t.siteName}</div>
            <div className="text-xs text-muted truncate">{t.siteTagline}</div>
          </div>
        </Link>
      </div>

      <nav className="border-t border-line">
        <div ref={navRef} className="mx-auto max-w-6xl px-2 flex overflow-x-auto [scrollbar-width:none]">
          {links.map((l) => {
            const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`px-3 py-3 text-sm whitespace-nowrap border-b-2 transition-colors ${
                  active ? "border-navy text-navy font-semibold" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
