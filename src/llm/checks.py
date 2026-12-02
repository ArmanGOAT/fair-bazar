"""Проверки ответа LLM кодом. Правило проекта: LLM предлагает — код решает.

Здесь нет вызовов API, поэтому всё покрыто тестами (tests/test_checks.py).
"""
from datetime import date


def verify_causes(causes: list[dict], seen_urls: set[str], spike_date: str) -> list[dict]:
    """Оставляет причины, у которых источник реально пришёл из поиска и дата не позже скачка."""
    spike = date.fromisoformat(spike_date)
    kept = []
    for cause in causes:
        if cause["url"] not in seen_urls:
            continue  # LLM сослался на то, чего не находил, — выбрасываем
        try:
            cause_date = date.fromisoformat(cause["date"])
        except ValueError:
            continue
        if cause_date > spike:
            continue  # причина после скачка не объясняет скачок
        kept.append(cause)
    return kept


def decide_verdict(causes: list[dict]) -> str:
    if any(cause["explains_rise"] for cause in causes):
        return "объяснено"
    if causes:
        return "частично"
    return "не объяснено"
