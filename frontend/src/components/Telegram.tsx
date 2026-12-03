// Ссылка на публичный Telegram-канал с ценами. По умолчанию — канал проекта: .env.local не в git,
// и без адреса по умолчанию ссылки пропадали у всех, кто не скопировал строку из .env.example.
// Другой канал — NEXT_PUBLIC_TELEGRAM_URL в frontend/.env.local; пустая строка там убирает ссылки.
import type { ReactNode, SVGProps } from "react";

export const TG_URL = process.env.NEXT_PUBLIC_TELEGRAM_URL ?? "https://t.me/fairbazar_notifier";

export function TelegramIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <path d="M21.5 4.5 2.8 11.7c-.8.3-.8 1.4 0 1.7l4.6 1.6 1.8 5.4c.2.6 1 .8 1.5.4l2.6-2.2 4.6 3.4c.6.4 1.4.1 1.6-.6L22.5 5.5c.2-.8-.6-1.4-1-1Z" />
      <path d="m7.4 14.9 8.9-5.6" />
    </svg>
  );
}

/** Текстовая ссылка «Подписаться в Telegram» (футер, главная). Не выводится без адреса канала. */
export function TelegramLink({ className = "", children }: { className?: string; children: ReactNode }) {
  if (!TG_URL) return null;
  return (
    <a href={TG_URL} target="_blank" rel="noopener noreferrer" className={className}>
      <TelegramIcon className="w-4 h-4 shrink-0" />
      {children}
    </a>
  );
}
