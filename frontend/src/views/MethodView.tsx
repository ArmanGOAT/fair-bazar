"use client";

import { useLang } from "@/lib/i18n";
import { TimeMachine } from "@/components/TimeMachine";
import type { Timeline } from "@/lib/types";
import { Check, Info } from "@/components/Icons";

export function MethodView({ timeline }: { timeline: Timeline | null }) {
  const { lang, t } = useLang();
  const ru = lang === "ru";

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 space-y-8">
      <header>
        <h1 className="text-4xl font-bold tracking-tight">{t.methodTitle}</h1>
        <p className="mt-3 text-[17px] text-muted">{t.methodLead}</p>
      </header>

      {/* Схема коридора — то же, что в README, но картинкой */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <svg viewBox="0 0 640 220" className="w-full h-auto" role="img"
          aria-label={ru ? "Цена выше нормы: лишняя часть — непонятно за что" : "Narx me’yordan yuqori: ortiqcha qism — indeks"}>
          <rect x="40" y="110" width="560" height="70" fill="#1e7b45" opacity="0.14" />
          <line x1="40" y1="110" x2="600" y2="110" stroke="#1e7b45" strokeDasharray="5 5" />
          <line x1="40" y1="145" x2="600" y2="145" stroke="#1e7b45" strokeOpacity="0.5" />
          <line x1="40" y1="40" x2="600" y2="40" stroke="#1f3a68" strokeWidth="2.5" />
          <rect x="470" y="40" width="34" height="70" fill="#b42318" opacity="0.85" />
          <text x="48" y="32" fontSize="13" fill="#1f3a68" fontWeight="600">{ru ? "Цена на бирже — 10,0 млн" : "Birja narxi — 10,0 mln"}</text>
          <text x="48" y="104" fontSize="13" fill="#1e7b45" fontWeight="600">{ru ? "Верх нормы — 8,2 млн" : "Me’yor yuqorisi — 8,2 mln"}</text>
          <text x="48" y="140" fontSize="12" fill="#1e7b45">{ru ? "Нормальная цена — 7,8 млн" : "Me’yoriy narx — 7,8 mln"}</text>
          <text x="48" y="174" fontSize="12" fill="#1e7b45">{ru ? "Низ нормы — 7,5 млн" : "Me’yor pasti — 7,5 mln"}</text>
          <text x="514" y="70" fontSize="13" fill="#b42318" fontWeight="700">18%</text>
          <text x="514" y="88" fontSize="11" fill="#5b6678">{ru ? "лишнее" : "ortiqcha"}</text>
          <text x="40" y="208" fontSize="12" fill="#5b6678">
            {ru ? "Лишняя часть = (10,0 − 8,2) / 10,0 = 18%: столько цены не объясняет рынок" : "Indeks = (10,0 − 8,2) / 10,0 = 18%: narxning shuncha qismini bozor izohlamaydi"}
          </text>
        </svg>
      </section>

      <section>
        <ol className="space-y-4">
          {t.steps.map(([title, text], i) => (
            <li key={title} className="flex gap-4 rounded-xl border border-line bg-surface p-5">
              <span className="shrink-0 grid place-items-center w-9 h-9 rounded-full bg-navy text-white font-semibold num">{i + 1}</span>
              <div>
                <h2 className="font-semibold text-lg">{title}</h2>
                <p className="mt-1 text-muted leading-relaxed">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-xl border border-line bg-surface p-6">
        <h2 className="text-xl font-semibold">{t.rulesTitle}</h2>
        <ul className="mt-4 space-y-3">
          {t.rules.map((r) => (
            <li key={r} className="flex gap-3">
              <span className="mt-0.5 w-6 h-6 rounded-full bg-ok-soft text-ok grid place-items-center shrink-0">
                <Check className="w-3.5 h-3.5" />
              </span>
              <span className="leading-relaxed">{r}</span>
            </li>
          ))}
        </ul>
      </section>

      <TimeMachine data={timeline} />

      <section className="rounded-xl border border-line border-l-[6px] border-l-navy bg-surface p-6">
        <h2 className="text-xl font-semibold">{t.caseTitle}</h2>
        <p className="mt-3 leading-relaxed">{t.caseText}</p>
      </section>

      <p className="flex gap-2 text-sm text-muted">
        <Info className="w-5 h-5 shrink-0 text-navy" /> {t.disclaimer}
      </p>
    </div>
  );
}
