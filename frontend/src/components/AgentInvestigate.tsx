"use client";

import { useEffect, useRef, useState } from "react";
import type { Card, ProductId } from "@/lib/types";
import { fetchCardClient, investigationStatus, startInvestigation } from "@/lib/api-client";
import { useLang } from "@/lib/i18n";
import { Sparkle } from "./Icons";
import { Button } from "./ui";

const POLL_MS = 3000;
const GIVE_UP_MS = 180_000; // ~3 минуты

type State = { kind: "idle" } | { kind: "running" } | { kind: "failed"; error: string } | { kind: "timeout" };

/** Кнопка «Проверить причины с ИИ»: запускает агента на неделю, опрашивает статус и отдаёт готовую карточку наверх. */
export function AgentInvestigate({ product, week, onCard }: { product: ProductId; week: string; onCard: (card: Card) => void }) {
  const { t } = useLang();
  const [state, setState] = useState<State>({ kind: "idle" });
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  async function run() {
    setState({ kind: "running" });
    try {
      let { status } = await startInvestigation(product, week);
      const startedAt = Date.now();
      let error: string | null = null;
      while (status !== "ready" && alive.current) {
        if (Date.now() - startedAt > GIVE_UP_MS) return setState({ kind: "timeout" });
        await new Promise((r) => setTimeout(r, POLL_MS));
        if (!alive.current) return;
        ({ status, error } = await investigationStatus(product, week));
        if (status === "failed") return setState({ kind: "failed", error: error ?? t.investigateFailed });
        if (status === "none") status = "running"; // задание ещё не успело появиться
      }
      if (alive.current) onCard(await fetchCardClient(product, week));
    } catch {
      if (alive.current) setState({ kind: "failed", error: t.investigateFailed });
    }
  }

  if (state.kind === "running") {
    return <p role="status" className="mt-4 rounded-lg bg-page px-4 py-3 text-sm text-muted">{t.investigating}</p>;
  }
  return (
    <div className="mt-4">
      {state.kind === "failed" && <p role="alert" className="mb-2 text-sm text-warn">{state.error}</p>}
      {state.kind === "timeout" && <p role="status" className="mb-2 text-sm text-muted">{t.investigateTimeout}</p>}
      <Button onClick={run}>
        <Sparkle className="h-4 w-4" />
        {state.kind === "failed" || state.kind === "timeout" ? t.investigateRetry : t.investigate}
      </Button>
    </div>
  );
}
