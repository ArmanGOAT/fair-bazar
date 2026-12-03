"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Info } from "./Icons";

/** Пустая страница с сообщением: ошибка, «не найдено». Один вид для всех таких состояний. */
export function StatePage({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-navy-soft text-navy">
        <Info className="h-6 w-6" />
      </span>
      <h1 className="mt-5 text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-muted leading-relaxed">{text}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

export function HomeLink({ label }: { label: string }) {
  return (
    <Link href="/" className="inline-flex items-center rounded-lg border border-navy px-4 py-2.5 font-semibold text-navy hover:bg-navy-soft transition-colors">
      {label}
    </Link>
  );
}
