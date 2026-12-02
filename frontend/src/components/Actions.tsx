"use client";

import { useState } from "react";
import type { IndexRow, ProductId } from "@/lib/types";
import { PRODUCTS } from "@/lib/products";
import { fmtMln, fmtShortDate, useLang } from "@/lib/i18n";
import { Modal } from "./Modal";
import { Button } from "./ui";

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
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<null | "text" | "link">(null);
  const text = complaintText(lang, product, row, t);

  async function copy(value: string, what: "text" | "link") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(what);
      setTimeout(() => setCopied(null), 2500);
    } catch {
      setCopied(null); // буфер обмена недоступен (например, не https) — текст можно выделить вручную
    }
  }

  return (
    <>
      <div className="grid gap-3">
        <Button onClick={() => setOpen(true)}>{t.complain}</Button>
        <Button variant="secondary" onClick={() => copy(window.location.href, "link")}>
          {copied === "link" ? `✓ ${t.linkCopied}` : t.shareLink}
        </Button>
      </div>
      <p className="mt-3 text-xs text-muted leading-relaxed">{t.actionsNote}</p>

      {open && (
        <Modal title={t.complaintTitle} onClose={() => { setOpen(false); setCopied(null); }}>
          <p className="text-sm text-muted mb-3">{t.complaintLead}</p>
          <textarea readOnly value={text} aria-label={t.complaintTitle}
            className="w-full h-64 rounded-lg border border-line bg-page p-3 text-sm leading-relaxed resize-none" />
          <Button className="mt-3 w-full" onClick={() => copy(text, "text")}>
            {copied === "text" ? `✓ ${t.copied}` : t.copy}
          </Button>
        </Modal>
      )}
    </>
  );
}
