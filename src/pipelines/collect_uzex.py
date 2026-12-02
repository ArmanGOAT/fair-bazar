"""Пайплайн 1. Сбор: скачать страницы uzex.uz и сохранить сырые снимки.

Сырой снимок — главный актив проекта: историю заявок биржа не хранит.
Поэтому ответ сайта сохраняется как есть, а разбирается отдельно (parse_uzex.py).
Если парсер ошибся — снимки можно разобрать заново.
"""
import os
from datetime import datetime
from pathlib import Path

import requests

from src.config import RAW_DIR, UZEX_PAGES, USER_AGENT


def fetch_page(name: str, url: str) -> Path:
    """Скачивает одну страницу и сохраняет её в data/raw/<name>/<дата_время>.<html|json>."""
    response = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=60)
    response.raise_for_status()

    is_json = "json" in response.headers.get("Content-Type", "")
    extension = "json" if is_json else "html"
    stamp = datetime.now().strftime("%Y-%m-%d_%H%M")

    folder = RAW_DIR / name
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{stamp}.{extension}"
    path.write_bytes(response.content)
    return path


def notify(text: str) -> None:
    """Сообщение в Telegram команды. Без токена просто печатает текст в лог."""
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")
    if not token or not chat_id:
        print(f"[notify] {text}")
        return
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    requests.post(url, data={"chat_id": chat_id, "text": text}, timeout=30)


def fetch_quote_history() -> list[Path]:
    """Скачивает историю недельных цен по каждому товару (JSON GetDynamics)."""
    from src.config import QUOTE_HASHES

    saved = []
    folder = RAW_DIR / "quotes"
    folder.mkdir(parents=True, exist_ok=True)
    for product, hashes in QUOTE_HASHES.items():
        for number, quote_hash in enumerate(hashes):
            url = f"https://uzex.uz/Quote/GetDynamics/{quote_hash}"
            response = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=60)
            response.raise_for_status()
            path = folder / f"{product}_{datetime.now():%Y-%m-%d}_{number}.json"
            path.write_bytes(response.content)
            saved.append(path)
    return saved


def run() -> list[Path]:
    """Собирает все страницы. Если одна упала — шлёт алерт и идёт дальше."""
    saved = []
    for name, url in UZEX_PAGES.items():
        if not url:
            print(f"[collect] пропуск «{name}»: адрес не задан в config.UZEX_PAGES")
            continue
        try:
            saved.append(fetch_page(name, url))
        except requests.RequestException as error:
            notify(f"Fair Bazar: сбор «{name}» упал: {error}")
    print(f"[collect] сохранено снимков: {len(saved)}")
    return saved
