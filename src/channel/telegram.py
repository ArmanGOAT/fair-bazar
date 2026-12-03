"""Публичный Telegram-канал: по отдельному посту на каждый товар с новыми торгами — картинка-карточка и подпись.

Подпись: сначала узбекский (новый латинский алфавит: ş, ç, ö, ğ — как на сайте), затем русский.
Кнопка под постом ведёт на страницу товара на сайте.
Пост выходит, только если у товара есть торги на последней неделе и эта неделя ещё не публиковалась.
Что уже опубликовано — в data/processed/channel_state.json (товар -> последняя неделя).

Настройка (переменные окружения или файл .env в корне):
    TELEGRAM_BOT_TOKEN   токен бота от @BotFather (бот — администратор канала с правом публикации)
    TELEGRAM_CHANNEL_ID  @имя_канала или числовой id (-100...)
    SITE_URL             адрес сайта, например https://fairbazar.uz — для кнопки «Подробнее»

TELEGRAM_CHAT_ID — это чат команды для технических тревог (collect_uzex.notify), не канал.
"""
import json
from pathlib import Path

import pandas as pd
import requests

from src.channel.card import draw_card
from src.config import PROCESSED_DIR
from src.pipelines.storage import load_table

STATE_PATH = PROCESSED_DIR / "channel_state.json"
PREVIEW_DIR = PROCESSED_DIR / "channel_preview"

# Порядок как на сайте (frontend/src/lib/products.ts). Узбекский — в новом алфавите.
PRODUCTS = {
    "propane": {"ru": "Газ (пропан)", "short_ru": "Газ", "uz": "Gaz (propan)", "short_uz": "Gaz"},
    "ai92": {"ru": "Бензин АИ-92", "short_ru": "Бензин", "uz": "AI-92 benzini", "short_uz": "Benzin"},
    "wheat": {"ru": "Пшеница 3 класса", "short_ru": "Пшеница", "uz": "3-sinf buğdoy", "short_uz": "Buğdoy"},
    "sugar": {"ru": "Сахар-песок", "short_ru": "Сахар", "uz": "Şakar", "short_uz": "Şakar"},
    "flour": {"ru": "Мука 1 сорт", "short_ru": "Мука", "uz": "1-nav un", "short_uz": "Un"},
}
MONTHS_RU = ["января", "февраля", "марта", "апреля", "мая", "июня",
             "июля", "августа", "сентября", "октября", "ноября", "декабря"]
MONTHS_UZ = ["yanvar", "fevral", "mart", "aprel", "may", "iyun",
             "iyul", "avgust", "sentyabr", "oktyabr", "noyabr", "dekabr"]

# Тексты — из frontend/src/lib/i18n.tsx, чтобы канал говорил теми же словами, что сайт
TEXT = {
    "uz": {
        "status": {"green": "Narx adolatli", "yellow": "Kuzatilmoqda", "red": "Narx oşirilgan"},
        "verdict": {"green": "{p} adolatli narxda", "yellow": "{p} me’yordan biroz qimmat", "red": "{p} me’yordan qimmat"},
        "week": "Hafta boşi: {d}",
        "now": "Hozir {price} mln söm tonnasi · me’yor {high} mln gaça",
        "week_change": "bir haftada",
        "since": "{d} savdosiga nisbatan",
        "of100": "Narxning har 100 sömidan {n} sömi — nima uçunligi noma’lum.",
        "of100zero": "Narx töliq bozor bilan izohlanadi.",
        "split": "Narx nimadan iborat",
        "ok": "bozor bilan izohlanadi",
        "extra": "nima uçunligi noma’lum",
        "disclaimer": "Indeks qoidabuzarlikni isbotlamaydi: u narxning qaysi qismini taşqi sabablar izohlamasligini körsatadi.",
        "more": "Batafsil",
    },
    "ru": {
        "status": {"green": "Цена честная", "yellow": "Присматриваемся", "red": "Цена завышена"},
        "verdict": {"green": "{p} по честной цене", "yellow": "{p} чуть дороже нормы", "red": "{p} дороже нормы"},
        "week": "Неделя с {d}",
        "now": "Сейчас {price} млн сум за тонну · норма до {high} млн",
        "week_change": "за неделю",
        "since": "к торгам {d}",
        "of100": "Из каждых 100 сумов цены {n} — непонятно за что.",
        "of100zero": "Цена полностью объясняется рынком.",
        "split": "Из чего состоит цена",
        "ok": "объясняется рынком",
        "extra": "непонятно за что",
        "disclaimer": "Индекс не доказывает нарушение: он показывает, какую часть цены не объясняют внешние причины.",
        "more": "Подробнее",
    },
}


def status(art_index: float) -> str:
    """Пороги как на сайте (statusOf в products.ts): 5% — присматриваемся, 10% — завышена."""
    if art_index >= 0.10:
        return "red"
    if art_index >= 0.05:
        return "yellow"
    return "green"


def fmt_mln(value: float) -> str:
    return f"{value / 1e6:.1f}".replace(".", ",")


def fmt_date(week: pd.Timestamp, lang: str, with_year: bool = True) -> str:
    if lang == "uz":
        text = f"{week.day}-{MONTHS_UZ[week.month - 1]}"
        return f"{week.year}-yil {text}" if with_year else text
    text = f"{week.day} {MONTHS_RU[week.month - 1]}"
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


def fresh_products(table: pd.DataFrame, posted: dict[str, str]) -> list[tuple[str, pd.DataFrame]]:
    """Товары с торгами на последней неделе, которую ещё не публиковали."""
    table = table.sort_values("week")
    newest = table["week"].max()
    out = []
    for product in PRODUCTS:
        rows = table[table["product"] == product]
        if rows.empty or rows["week"].iloc[-1] < newest:
            continue  # на последней неделе не торговался
        if rows["week"].iloc[-1].strftime("%Y-%m-%d") > posted.get(product, ""):
            out.append((product, rows))
    return out


def _change(rows: pd.DataFrame, lang: str) -> str:
    if len(rows) < 2:
        return ""
    last, prev = rows.iloc[-1], rows.iloc[-2]
    t = TEXT[lang]
    when = t["week_change"] if (last["week"] - prev["week"]).days == 7 \
        else t["since"].format(d=fmt_date(prev["week"], lang, with_year=False))
    return f" ({fmt_change(last['price'] / prev['price'] - 1)} {when})"


def card_content(product: str, rows: pd.DataFrame) -> dict:
    """Тексты и числа для картинки."""
    last = rows.iloc[-1]
    st = status(last["art_index"])
    extra = round(last["art_index"] * 100)
    content = {"status": st, "ok": 100 - extra, "extra": extra}
    for lang in ("uz", "ru"):
        t, names = TEXT[lang], PRODUCTS[product]
        content[f"meta_{lang}"] = f"{names[lang]} · {t['week'].format(d=fmt_date(last['week'], lang))}"
        content[f"title_{lang}"] = t["verdict"][st].format(p=names[f"short_{lang}"])
        content[f"now_{lang}"] = t["now"].format(price=fmt_mln(last["price"]), high=fmt_mln(last["high"]))
        content[f"ok_{lang}"] = t["ok"]
        content[f"extra_{lang}"] = t["extra"]
    content["chip"] = f"{TEXT['uz']['status'][st]} · {TEXT['ru']['status'][st]}"
    content["split_title"] = f"{TEXT['uz']['split']} · {TEXT['ru']['split']}"
    return content


def caption(product: str, rows: pd.DataFrame) -> str:
    """Подпись к картинке: узбекский блок, затем русский. Telegram ограничивает подпись 1024 символами."""
    last = rows.iloc[-1]
    st = status(last["art_index"])
    extra = round(last["art_index"] * 100)
    blocks = []
    for lang in ("uz", "ru"):
        t, names = TEXT[lang], PRODUCTS[product]
        lines = [
            f"<b>{t['verdict'][st].format(p=names[f'short_{lang}'])}</b>",
            t["now"].format(price=fmt_mln(last["price"]), high=fmt_mln(last["high"])) + _change(rows, lang),
            t["of100"].format(n=extra) if extra >= 1 else t["of100zero"],
        ]
        alert = str(last.get("alert_public") or "").strip()
        if alert and lang == "ru":  # причины тревоги конвейер пишет по-русски
            lines.append(f"⚠️ {alert[:1].upper()}{alert[1:]}")
        lines.append(f"<i>{t['disclaimer']}</i>")
        blocks.append("\n".join(lines))
    return "\n\n".join(blocks)


def build_posts(table: pd.DataFrame, posted: dict[str, str], site_url: str | None) -> list[dict]:
    """По посту на каждый товар с новой неделей: картинка, подпись, кнопка."""
    base = (site_url or "").rstrip("/")
    posts = []
    for product, rows in fresh_products(table, posted):
        buttons = []
        if base.startswith("https://"):  # Telegram не принимает в кнопках http://localhost и адреса без https
            label = f"{TEXT['uz']['more']} · {TEXT['ru']['more']} →"
            buttons = [[{"text": label, "url": f"{base}/product/{product}"}]]
        posts.append({
            "product": product,
            "week": rows["week"].iloc[-1].strftime("%Y-%m-%d"),
            "caption": caption(product, rows),
            "card": card_content(product, rows),
            "buttons": buttons,
        })
    return posts


def send_photo(png: bytes, text: str, buttons: list, token: str, chat_id: str) -> None:
    data = {"chat_id": chat_id, "caption": text, "parse_mode": "HTML"}
    if buttons:
        data["reply_markup"] = json.dumps({"inline_keyboard": buttons}, ensure_ascii=False)
    response = requests.post(f"https://api.telegram.org/bot{token}/sendPhoto", data=data,
                             files={"photo": ("card.png", png, "image/png")}, timeout=60)
    result = response.json()
    if not result.get("ok"):
        # Токен в ошибку не попадает: печатаем только ответ Telegram
        raise RuntimeError(f"Telegram не принял пост: {result.get('description', response.status_code)}")


def run(token: str | None, chat_id: str | None, site_url: str | None,
        dry_run: bool = False, force: bool = False) -> int:
    """Публикует посты по товарам с новыми неделями. Возвращает число постов (в dry-run — подготовленных)."""
    table = load_table("index_table")
    posts = build_posts(table, {} if force else load_state(), site_url)
    if not posts:
        print("[channel] новых недель нет — постов не будет")
        return 0
    if not site_url or not site_url.startswith("https://"):
        print("[channel] SITE_URL не задан или не https — посты выйдут без кнопки «Подробнее»")

    send = not dry_run and token and chat_id
    if not dry_run and not send:
        print("[channel] нет TELEGRAM_BOT_TOKEN или TELEGRAM_CHANNEL_ID — сохраняю посты для просмотра вместо отправки")
    for post in posts:
        png = draw_card(post["card"])
        if send:
            send_photo(png, post["caption"], post["buttons"], token, chat_id)
            save_state({**load_state(), post["product"]: post["week"]})  # после каждого поста: сбой не задвоит уже отправленные
            print(f"[channel] опубликовано: {post['product']} {post['week']}")
        else:
            PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
            path = PREVIEW_DIR / f"{post['product']}_{post['week']}.png"
            path.write_bytes(png)
            print(f"\n--- {post['product']} ({path}) ---\n{post['caption']}")
            for row in post["buttons"]:
                print("  ".join(f"[{b['text']}]({b['url']})" for b in row))
    return len(posts)
