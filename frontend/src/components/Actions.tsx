"use client";

import { useState } from "react";
import type { IndexRow, ProductId } from "@/lib/types";
import { PRODUCTS } from "@/lib/products";
import { fmtMln, fmtShortDate, useLang } from "@/lib/i18n";
import { Modal } from "./Modal";

function complaintText(lang: "ru" | "uz", product: ProductId, row: IndexRow, t: ReturnType<typeof useLang>["t"]) {
  const extra = Math.round(row.art_index * 100);
  if (lang === "uz")
    return `Raqobatni rivojlantirish va iste’molchilar huquqlarini himoya qilish qo‘mitasiga

Men, fuqaro __________, ${fmtShortDate(row.week)} haftasida tovar birjasida «${PRODUCTS[product].uz}» narxi ${fmtMln(row.price, t)} so‘m/t ni tashkil etganini ma’lum qilaman. Fair Bazar hisob-kitobiga ko‘ra, jahon narxlari, kurs, yetkazib berish va mavsum bilan izohlanadigan narx ${fmtMln(row.high, t)} so‘m/t dan oshmaydi. Narxning taxminan ${extra}% i izohlanmagan.

Ushbu narx o‘sishining asosliligini tekshirishingizni so‘rayman.

Sana: ____________  Imzo: ____________`;
  return `В Комитет по развитию конкуренции и защите прав потребителей

Я, гражданин(ка) __________, сообщаю, что на неделе ${fmtShortDate(row.week)} цена на товар «${PRODUCTS[product].ru}» на товарной бирже составила ${fmtMln(row.price, t)} сум/т. По расчёту сервиса Fair Bazar, цена, которую объясняют мировые цены, курс, доставка и сезон, — не выше ${fmtMln(row.high, t)} сум/т. Около ${extra}% цены не объясняется рыночными причинами.

Прошу проверить обоснованность роста цены.

Дата: ____________  Подпись: ____________`;
}

export function Actions({ product, row }: { product: ProductId; row: IndexRow }) {
  const { lang, t } = useLang();
  const [open, setOpen] = useState<null | "complain" | "subscribe">(null);
  const [copied, setCopied] = useState(false);
  const text = complaintText(lang, product, row, t);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          onClick={() => setOpen("subscribe")}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy px-4 py-3 font-semibold text-white hover:bg-navy-dark transition-colors"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden>
            <path d="M21.5 4.2 2.9 11.4c-1 .4-1 1.6 0 1.9l4.6 1.5 1.8 5.5c.2.7 1.1.9 1.6.4l2.6-2.4 4.7 3.5c.6.4 1.4.1 1.6-.6l3.2-15.3c.2-.9-.6-1.6-1.5-1.3zM9.8 14.3l8.3-7.4-6.9 8.9-.3 3.2z" />
          </svg>
          {t.subscribe}
        </button>
        <button
          onClick={() => setOpen("complain")}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-navy px-4 py-3 font-semibold text-navy hover:bg-navy-soft transition-colors"
        >
          {t.complain}
        </button>
      </div>

      {open === "complain" && (
        <Modal title={t.complaintTitle} onClose={() => { setOpen(null); setCopied(false); }}>
          <p className="text-sm text-muted mb-3">{t.complaintLead}</p>
          <textarea readOnly value={text}
            className="w-full h-64 rounded-lg border border-line bg-page p-3 text-sm leading-relaxed resize-none" />
          <button
            onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); }}
            className="mt-3 w-full rounded-lg bg-navy px-4 py-2.5 font-semibold text-white hover:bg-navy-dark"
          >
            {copied ? `✓ ${t.copied}` : t.copy}
          </button>
        </Modal>
      )}

      {open === "subscribe" && (
        <Modal title={t.subscribeTitle} onClose={() => setOpen(null)}>
          <p className="text-[15px] leading-relaxed">{t.subscribeText}</p>
        </Modal>
      )}
    </>
  );
}
