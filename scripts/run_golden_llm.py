"""Проверка LLM-агента на эталонных эпизодах data/golden/episodes.csv (нужна запущенная Ollama).

    python -m scripts.run_golden_llm

Печатает таблицу «вердикт / ожидаемый вердикт» в Markdown (для описания PR), время на карточку
и число выдуманных ссылок (должно быть 0: каждая ссылка в карточке — из найденных новостей).
"""
import time

import pandas as pd

from src.config import GOLDEN_DIR
from src.llm.explainer import explain_alert


def main() -> None:
    episodes = pd.read_csv(GOLDEN_DIR / "episodes.csv", dtype=str)
    rows, invented = [], 0
    for ep in episodes.itertuples():
        started = time.perf_counter()
        card = explain_alert(ep.product, ep.week, ep.spike_date)
        seconds = time.perf_counter() - started
        bad = [c["url"] for c in card["causes"] if c["url"] not in card["news_found"]]
        invented += len(bad)
        ok = "—" if ep.true_verdict == "?" else ("✅" if card["verdict"] == ep.true_verdict else "❌")
        sources = ", ".join(c["url"] for c in card["causes"]) or "—"
        rows.append(f"| {ep.product} | {ep.week} | {card['verdict']} | {ep.true_verdict} | {ok} | "
                    f"{card['dropped_causes']} | {seconds:.0f} с | {sources} |")
        print(f"[{ep.product} {ep.week}] {card['verdict']} за {seconds:.0f} с")

    print("\n| Товар | Неделя | Вердикт | Ожидаемый | Совпало | Отброшено причин | Время | Источники |")
    print("|---|---|---|---|---|---|---|---|")
    print("\n".join(rows))
    print(f"\nВыдуманных ссылок в карточках: {invented}")


if __name__ == "__main__":
    main()
