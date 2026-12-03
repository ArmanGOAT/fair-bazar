"use client";

import { useState } from "react";
import type { AskResponse, ProductId } from "@/lib/types";
import { askAi } from "@/lib/api-client";
import { PRODUCTS } from "@/lib/products";
import { useLang } from "@/lib/i18n";
import { aiText } from "@/lib/uzbek";
import { Sparkle } from "./Icons";
import { Button } from "./ui";

type State =
  | { kind: "idle" }
  | { kind: "loading"; question: string }
  | { kind: "done"; question: string; result: AskResponse }
  | { kind: "error"; question: string; offline: boolean };

/** «Спросить ИИ»: вопрос о цене товара -> POST /ask (локальная модель или автосводка, если модель выключена). */
export function AskPanel({ product, apiAvailable }: { product: ProductId; apiAvailable: boolean }) {
  const { lang, t } = useLang();
  const [question, setQuestion] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const name = lang === "ru" ? PRODUCTS[product].shortRu : PRODUCTS[product].shortUz;
  const busy = state.kind === "loading";

  async function send(q: string) {
    const text = q.trim();
    if (!text || busy) return;
    setState({ kind: "loading", question: text });
    try {
      const result = await askAi(text, product, lang);
      setState({ kind: "done", question: text, result });
      setQuestion("");
    } catch (e) {
      setState({ kind: "error", question: text, offline: e instanceof TypeError });
    }
  }

  if (!apiAvailable) {
    return <p className="rounded-lg bg-page px-4 py-3 text-sm text-muted">{t.askOffline}</p>;
  }

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); send(question); }} className="flex gap-2">
        <label htmlFor="ask" className="sr-only">{t.askLabel}</label>
        <input
          id="ask" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={500}
          placeholder={t.askPlaceholder(name)} disabled={busy}
          className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2.5 text-[15px] placeholder:text-muted/70 focus:border-navy focus:outline-none disabled:bg-page"
        />
        <Button type="submit" disabled={busy || !question.trim()} className="shrink-0">
          {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden /> : t.askSend}
        </Button>
      </form>

      {state.kind !== "loading" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {t.askExamples(name).map((ex) => (
            <button key={ex} type="button" onClick={() => send(ex)}
              className="rounded-full border border-line px-3 py-1 text-sm text-muted hover:border-navy hover:text-navy transition-colors">
              {ex}
            </button>
          ))}
        </div>
      )}

      {state.kind !== "idle" && (
        <div className="mt-4 rounded-lg border border-line bg-page p-4" aria-live="polite">
          <div className="text-sm text-muted">«{state.question}»</div>
          {state.kind === "loading" && (
            <div className="mt-3 space-y-2" aria-label={t.askThinking}>
              <div className="h-3 w-11/12 animate-pulse rounded bg-line" />
              <div className="h-3 w-4/5 animate-pulse rounded bg-line" />
              <div className="h-3 w-2/3 animate-pulse rounded bg-line" />
              <p className="pt-1 text-xs text-muted">{t.askThinking}</p>
            </div>
          )}
          {state.kind === "done" && (
            <>
              <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line">{aiText(state.result.answer, lang)}</p>
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted">
                <Sparkle className="h-3.5 w-3.5" />
                {state.result.mode === "llm" ? t.askModeLlm : t.askModeAuto}
              </p>
            </>
          )}
          {state.kind === "error" && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-bad">{state.offline ? t.askErrorOffline : t.askError}</p>
              <Button variant="secondary" className="py-1.5 text-sm" onClick={() => send(state.question)}>{t.retry}</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
