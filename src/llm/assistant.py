"""«Спросить ИИ»: ответ на вопрос человека о цене товара — только по данным Fair Bazar.

Если есть ключ ANTHROPIC_API_KEY — отвечает Claude по нашему контексту (цены, индекс, причины, новости).
Если ключа нет или API недоступен — автоматический ответ по правилам (mode = "auto").
"""
import os

import pandas as pd

from src.config import LLM_MODEL, MANUAL_DIR, PRODUCTS
from src.pipelines.storage import load_table

SYSTEM = """Ты помощник сайта Fair Bazar. Отвечаешь обычным людям (даже школьникам) на вопросы о цене товара.
Правила:
- Используй только факты из блока ДАННЫЕ. Если ответа там нет — так и скажи.
- 3–5 коротких предложений, простые слова, без терминов «индекс», «паритет», «квантиль».
- «Необъяснённая часть цены» — это часть цены, которую не объясняют мировые цены, курс, доставка и сезон. Это не доказательство сговора — никого не обвиняй.
- Отвечай на языке вопроса (русский или узбекский)."""


def build_context(product: str, card: dict) -> str:
    """Факты для ответа: последние недели индекса, причины из карточки, свежие новости."""
    table = load_table("index_table")
    rows = table[table["product"] == product].sort_values("week").tail(8)
    lines = [f"Товар: {PRODUCTS[product]['name']}"]
    for _, row in rows.iterrows():
        lines.append(f"{row['week']:%d.%m.%Y}: цена {row['price'] / 1e6:.2f} млн сум/т, норма до {row['high'] / 1e6:.2f} млн, "
                     f"необъяснённая часть {row['art_index']:.0%}")
    lines.append(f"Вывод: {card['verdict']}. {card['explanation_ru']}")
    for cause in card["causes"]:
        lines.append(f"Проверено: {cause['cause_ru']} — {cause['change']} ({'объясняет рост' if cause['explains'] else 'не объясняет рост'})")
    news = pd.read_csv(MANUAL_DIR / "news.csv").tail(5)
    for _, item in news.iterrows():
        lines.append(f"Новость {item['date']}: {item['title']} — {item['text']}")
    return "\n".join(lines)


def auto_answer(question: str, card: dict, rows: pd.DataFrame) -> str:
    """Ответ без LLM: по ключевым словам вопроса."""
    q = question.lower()
    last = rows.iloc[-1]
    rising = len(rows) > 1 and last["art_index"] > rows.iloc[-2]["art_index"]
    if any(word in q for word in ["надолго", "долго", "будет", "дальше", "uzoq", "keyin"]):
        trend = "растёт" if rising else "не растёт"
        return (f"Сейчас необъяснённая часть цены {last['art_index']:.0%} и она {trend}. "
                "Мы предупреждаем заранее, когда она становится 3% и больше и продолжает расти — подпишитесь, чтобы узнать первыми.")
    if any(word in q for word in ["делать", "что мне", "nima qil", "qanday"]):
        return ("Если цена завышена: не спешите с крупной покупкой, сравните цены у разных продавцов "
                "и подайте жалобу в Комитет по конкуренции — кнопка «Пожаловаться» подготовит текст с нашими цифрами.")
    return card["explanation_ru"]


def answer(product: str, question: str, card: dict) -> dict:
    rows = load_table("index_table")
    rows = rows[rows["product"] == product].sort_values("week")
    if os.getenv("ANTHROPIC_API_KEY"):
        try:
            from src.llm.client import FALLBACK, get_client, text_of

            message = get_client().beta.messages.create(
                model=LLM_MODEL, max_tokens=2000, system=SYSTEM,
                output_config={"effort": "low"},
                messages=[{"role": "user", "content": f"ДАННЫЕ:\n{build_context(product, card)}\n\nВОПРОС: {question}"}],
                **FALLBACK,
            )
            if message.stop_reason != "refusal":
                return {"answer": text_of(message), "mode": "llm", "sources": card["sources"]}
        except Exception as error:  # нет сети, лимит и т. п. — отвечаем без LLM
            print(f"[ask] LLM недоступна: {error}")
    return {"answer": auto_answer(question, card, rows), "mode": "auto", "sources": card["sources"]}
