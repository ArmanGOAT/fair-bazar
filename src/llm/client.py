"""Общий клиент Claude. Ключ берётся из переменной окружения ANTHROPIC_API_KEY."""
import anthropic

# Если модель откажет (stop_reason == "refusal"), API сам повторит запрос на запасной модели.
FALLBACK = {"betas": ["server-side-fallback-2026-07-01"], "fallbacks": "default"}


def get_client() -> anthropic.Anthropic:
    return anthropic.Anthropic()


def text_of(message) -> str:
    """Весь текст ответа (без блоков размышлений и вызовов инструментов)."""
    return "\n".join(block.text for block in message.content if block.type == "text")
