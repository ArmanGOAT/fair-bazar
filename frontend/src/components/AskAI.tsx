"use client";

import { useState } from "react";
import type { AskResponse, ProductId } from "@/lib/types";
import { askAI } from "@/lib/api";
import { fmtShortDate, useLang } from "@/lib/i18n";
import { Sparkle } from "@/components/Icons";

const MAX = 500;

export function AskAI({ product }: { product: ProductId }) {
  const { t } = useLang();
  const [q, setQ] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [res, setRes] = useState<AskResponse | null>(null);

  async function send(text: string) {
    const question = text.trim();
    if (!question) return setFieldError(t.askEmpty);
    if (question.length > MAX) return setFieldError(t.askTooLong);
    setFieldError("");
    setError(false);
    setLoading(true);
    try {
      setRes(await askAI(product, question));
    } catch {
      setRes(null);
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <span className="w-8 h-8 rounded-lg bg-navy-soft text-navy grid place-items-center">
          <Sparkle className="w-4.5 h-4.5" />
        </span>
        <h2 className="text-lg font-semibold">{t.askTitle}</h2>
      </div>
      <p className="mt-2 text-sm text-muted">{t.askLead}</p>

      <div className="mt-3 flex flex-wrap gap-2">
        {t.askPresets.map((p) => (
          <button key={p} type="button" disabled={loading}
            onClick={() => { setQ(p); void send(p); }}
            className="rounded-full border border-line bg-page px-3 py-1.5 text-sm hover:border-navy hover:text-navy disabled:opacity-50">
            {p}
          </button>
        ))}
      </div>

      <form className="mt-3" noValidate onSubmit={(e) => { e.preventDefault(); void send(q); }}>
        <div className="flex gap-2">
          <input type="text" value={q} maxLength={MAX} placeholder={t.askPlaceholder}
            aria-label={t.askTitle} aria-invalid={!!fieldError} aria-describedby={fieldError ? "ask-err" : undefined}
            onChange={(e) => { setQ(e.target.value); if (fieldError) setFieldError(""); }}
            className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-[15px]" />
          <button type="submit" disabled={loading}
            className="shrink-0 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-dark disabled:opacity-60">
            {loading ? t.askSending : t.askSend}
          </button>
        </div>
        {fieldError && <p id="ask-err" role="alert" className="mt-1.5 text-sm text-bad">{fieldError}</p>}
      </form>

      <div aria-live="polite">
        {loading && <p className="mt-4 text-sm text-muted">{t.askSending}</p>}
        {error && <p role="alert" className="mt-4 rounded-lg bg-bad-soft p-3 text-sm text-bad">{t.askError}</p>}
        {res && !loading && (
          <div className="mt-4 rounded-xl bg-navy-soft p-4">
            <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${res.mode === "llm" ? "bg-navy text-white" : "bg-surface text-muted border border-line"}`}>
              {res.mode === "llm" ? t.askBadgeLlm : t.askBadgeAuto}
            </span>
            <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line">{res.answer}</p>
            {res.sources.length > 0 && (
              <div className="mt-3 text-sm">
                <div className="font-medium text-muted">{t.askSources}</div>
                <ul className="mt-1 space-y-1">
                  {res.sources.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-navy underline break-words">{s.title}</a>
                      {s.date && <span className="text-muted num"> · {fmtShortDate(s.date)}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
