"""Публичный Telegram-канал: бот публикует новые цены недели и даёт ссылки на страницы товаров.

Пост выходит, только когда у какого-то товара появилась неделя, которой ещё не было в канале.
Что уже опубликовано — в data/processed/channel_state.json (товар -> последняя неделя).

Настройка (переменные окружения или файл .env в корне):
    TELEGRAM_BOT_TOKEN   токен бота от @BotFather (бот — администратор канала с правом публикации)
    TELEGRAM_CHANNEL_ID  @имя_канала или числовой id (-100...)
    SITE_URL             адрес сайта, например https://fairbazar.uz — для кнопок «Подробнее»

TELEGRAM_CHAT_ID — это чат команды для технических тревог (collect_uzex.notify), не канал.
"""
import json
from pathlib import Path

import pandas as pd
import requests

from src.config import PROCESSED_DIR
from src.pipelines.storage import load_table

STATE_PATH = PROCESSED_DIR / "channel_state.json"

# Порядок и названия — как на сайте (frontend/src/lib/products.ts)
PRODUCTS = {
    "propane": ("Газ (пропан)", "Газ"),
    "ai92": ("Бензин АИ-92", "Бензин"),
    "wheat": ("Пшеница 3 класса", "Пшеница"),
    "sugar": ("Сахар-песок", "Сахар"),
    "flour": ("Мука 1 сорт", "Мука"),
}
MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня",
          "июля", "августа", "сентября", "октября", "ноября", "декабря"]
DISCLAIMER = ("Индекс не доказывает нарушение: он показывает, какую часть цены "
              "не объясняют мировые цены, курс, доставка и сезон.")


def status(art_index: float) -> tuple[str, str]:
    """Пороги как на сайте (statusOf в products.ts): 5% — присматриваемся, 10% — завышена."""
    if art_index >= 0.10:
        return "🔴", "цена завышена"
    if art_index >= 0.05:
        return "🟡", "присматриваемся"
    return "🟢", "цена честная"


def fmt_mln(value: float) -> str:
    return f"{value / 1e6:.1f}".replace(".", ",")


def fmt_date(week: pd.Timestamp, with_year: bool = True) -> str:
    text = f"{week.day} {MONTHS[week.month - 1]}"
    return f"{text} {week.year}" if with_year else text


def fmt_change(change: float) -> str:
    sign = "+" if change > 0 else "−" if change < 0 else "±"
    return f"{sign}{abs(change) * 100:.1f}%".replace(".", ",")


def load_state(path: Path = STATE_PATH) -> dict[str, str]:
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def save_state(state: dict[str, str], path: Path = STATE_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")


def product_line(product: str, rows: pd.DataFrame) -> str:
    """Две-три строки о товаре: цена и изменение, норма, тревога."""
    last = rows.iloc[-1]
    name = PRODUCTS[product][0]
    emoji, label = status(last["art_index"])
    line = f"{emoji} <b>{name}</b> — {fmt_mln(last['price'])} млн сум/т"
    if len(rows) > 1:
        prev = rows.iloc[-2]
        change = last["price"] / prev["price"] - 1
        gap_days = (last["week"] - prev["week"]).days
        when = "за неделю" if gap_days == 7 else f"к торгам {fmt_date(prev['week'], with_year=False)}"
        line += f" ({fmt_change(change)} {when})"
    unexplained = round(last["art_index"] * 100)
    detail = f"Норма до {fmt_mln(last['high'])} млн · {label}"
    if unexplained >= 1:
        detail += f": {unexplained} из 100 сумов непонятно за что"
    line += "\n" + detail
    alert = str(last.get("alert_public") or "").strip()
    if alert:
        line += f"\n⚠️ {alert[:1].upper()}{alert[1:]}"
    return line


def build_post(table: pd.DataFrame, posted: dict[str, str], site_url: str | None) -> dict | None:
    """Текст поста, кнопки и новые недели. None — нового нет, публиковать нечего."""
    table = table.sort_values("week")
    newest = table["week"].max()
    fresh, stale = [], []
    for product in PRODUCTS:
        rows = table[table["product"] == product]
        if rows.empty:
            continue
        last = rows["week"].iloc[-1]
        if last < newest:
            stale.append((product, rows))  # на последней неделе не торговался
        elif last.strftime("%Y-%m-%d") > posted.get(product, ""):
            fresh.append((product, rows))
    if not fresh:
        return None

    parts = [f"<b>Цены на бирже · неделя с {fmt_date(newest)}</b>"]
    parts += [product_line(product, rows) for product, rows in fresh]
    if stale:
        quiet = ", ".join(f"{PRODUCTS[p][1].lower()} (с {fmt_date(rows['week'].iloc[-1])})" for p, rows in stale)
        parts.append(f"Нет новых торгов: {quiet}")
    parts.append(f"<i>{DISCLAIMER}</i>")

    buttons = []
    base = (site_url or "").rstrip("/")
    if base.startswith("https://"):  # Telegram не принимает в кнопках http://localhost и адреса без https
        row = [{"text": f"{PRODUCTS[p][1]} →", "url": f"{base}/product/{p}"} for p, _ in fresh]
        buttons = [row[i:i + 3] for i in range(0, len(row), 3)]
        buttons.append([{"text": "Все товары на сайте", "url": base}])

    return {
        "text": "\n\n".join(parts),
        "buttons": buttons,
        "weeks": {p: rows["week"].iloc[-1].strftime("%Y-%m-%d") for p, rows in fresh},
    }


def send(text: str, buttons: list, token: str, chat_id: str) -> None:
    payload = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "link_preview_options": {"is_disabled": True},
    }
    if buttons:
        payload["reply_markup"] = {"inline_keyboard": buttons}
    response = requests.post(f"https://api.telegram.org/bot{token}/sendMessage", json=payload, timeout=30)
    data = response.json()
    if not data.get("ok"):
        # Токен в ошибку не попадает: печатаем только ответ Telegram
        raise RuntimeError(f"Telegram не принял пост: {data.get('description', response.status_code)}")


def run(token: str | None, chat_id: str | None, site_url: str | None,
        dry_run: bool = False, force: bool = False) -> bool:
    """Публикует пост, если есть новые недели. Возвращает True, если пост вышел (или напечатан в dry-run)."""
    table = load_table("index_table")
    posted = {} if force else load_state()
    post = build_post(table, posted, site_url)
    if post is None:
        print("[channel] новых недель нет — пост не нужен")
        return False

    if not site_url or not site_url.startswith("https://"):
        print("[channel] SITE_URL не задан или не https — пост выйдет без кнопок «Подробнее»")
    if dry_run or not (token and chat_id):
        if not dry_run:
            print("[channel] нет TELEGRAM_BOT_TOKEN или TELEGRAM_CHANNEL_ID — печатаю пост вместо отправки")
        print(post["text"])
        for row in post["buttons"]:
            print("  ".join(f"[{b['text']}]({b['url']})" for b in row))
        return True

    send(post["text"], post["buttons"], token, chat_id)
    save_state({**load_state(), **post["weeks"]})
    print(f"[channel] опубликовано: {', '.join(post['weeks'])}")
    return True
