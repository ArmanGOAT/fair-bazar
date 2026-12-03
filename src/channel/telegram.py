"""Публичный Telegram-канал: по отдельному посту на каждый товар с новыми торгами — картинка-карточка и подпись.

Подпись: сначала узбекский (новый латинский алфавит: ş, ç, ö, ğ — как на сайте), затем русский.
Кнопка под постом ведёт на страницу товара на сайте.
Пост выходит по каждому товару, у которого есть ещё не опубликованная неделя: новые торги или новый товар.
Без истории постов (первый запуск, --replace) — по всем товарам; без торгов на последней неделе — серая карточка «нет торгов».
Что уже опубликовано и id постов — в data/processed/channel_state.json.
replace (--replace): удалить прежние посты бота и опубликовать последнюю неделю заново — так делает демо-скрипт
при каждом запуске, потому что у туннеля каждый раз новый адрес. Telegram даёт удалять посты не старше 48 часов.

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
    "urea": {"ru": "Карбамид", "short_ru": "Карбамид", "uz": "Karbamid", "short_uz": "Karbamid"},
    "nitrate": {"ru": "Аммиачная селитра", "short_ru": "Селитра", "uz": "Ammiakli selitra", "short_uz": "Selitra"},
    "ammophos": {"ru": "Аммофос", "short_ru": "Аммофос", "uz": "Ammofos", "short_uz": "Ammofos"},
    "potash": {"ru": "Калий хлористый", "short_ru": "Калий", "uz": "Kaliy xlorid", "short_uz": "Kaliy"},
    "copper": {"ru": "Медь катодная", "short_ru": "Медь", "uz": "Katod mis", "short_uz": "Mis"},
    "barley": {"ru": "Ячмень", "short_ru": "Ячмень", "uz": "Arpa", "short_uz": "Arpa"},
    "amsulfate": {"ru": "Сульфат аммония", "short_ru": "Сульфат аммония", "uz": "Ammoniy sulfat", "short_uz": "Ammoniy sulfat"},
    "superphosphate": {"ru": "Суперфосфат", "short_ru": "Суперфосфат", "uz": "Superfosfat", "short_uz": "Superfosfat"},
    "fueloil": {"ru": "Топочный мазут", "short_ru": "Мазут", "uz": "Yoqilği mazuti", "short_uz": "Mazut"},
    "kerosene": {"ru": "Керосин технический", "short_ru": "Керосин", "uz": "Texnik kerosin", "short_uz": "Kerosin"},
    "crude": {"ru": "Нефть сырая", "short_ru": "Нефть", "uz": "Xom neft", "short_uz": "Neft"},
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
        "stale_status": "Savdo bölmagan",
        "stale_title": "{p}: savdo bölmagan",
        "last_trade": "Oxirgi savdo: {d}",
        "last_price": "Oxirgi narx {price} mln söm tonnasi · me’yor {high} mln gaça",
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
        "stale_status": "Нет торгов",
        "stale_title": "{p}: нет новых торгов",
        "last_trade": "Последние торги: неделя с {d}",
        "last_price": "Последняя цена {price} млн сум за тонну · норма до {high} млн",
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


def load_state(path: Path = STATE_PATH) -> dict:
    """{"posted": {товар: неделя}, "messages": {товар: [id постов в канале]}}.

    id нужны, чтобы при новом запуске демо удалить посты со старой ссылкой (--replace).
    Старый формат файла (просто {товар: неделя}) читается как "posted".
    """
    if not path.exists():
        return {"posted": {}, "messages": {}}
    data = json.loads(path.read_text(encoding="utf-8"))
    if "posted" not in data:
        data = {"posted": data, "messages": {}}
    data.setdefault("messages", {})
    return data


def save_state(state: dict, path: Path = STATE_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")


def names(product: str) -> dict:
    """Названия товара. Новый товар, которого нет в PRODUCTS, берёт русское название из config —
    узбекское стоит добавить в PRODUCTS выше."""
    if product in PRODUCTS:
        return PRODUCTS[product]
    from src.config import PRODUCTS as CONFIG_PRODUCTS

    name = CONFIG_PRODUCTS.get(product, {}).get("name", product)
    return {"ru": name, "short_ru": name, "uz": name, "short_uz": name}


def products_to_post(table: pd.DataFrame, posted: dict[str, str]) -> list[tuple[str, pd.DataFrame, bool]]:
    """(товар, ряды, нет_новых_торгов) для товаров, у которых есть неделя, ещё не попавшая в канал.

    Сюда попадают и новые торги, и новый товар, которого в канале ещё не было.
    Без истории постов (первый запуск или --replace) — все товары; не торговавшиеся на последней неделе
    помечаются «нет торгов».
    """
    table = table.sort_values("week")
    newest = table["week"].max()
    order = list(PRODUCTS) + sorted(set(table["product"]) - set(PRODUCTS))
    out = []
    for product in order:
        rows = table[table["product"] == product]
        if rows.empty:
            continue
        last = rows["week"].iloc[-1]
        if last.strftime("%Y-%m-%d") > posted.get(product, ""):
            out.append((product, rows, last < newest))
    return out


def _change(rows: pd.DataFrame, lang: str) -> str:
    if len(rows) < 2:
        return ""
    last, prev = rows.iloc[-1], rows.iloc[-2]
    t = TEXT[lang]
    when = t["week_change"] if (last["week"] - prev["week"]).days == 7 \
        else t["since"].format(d=fmt_date(prev["week"], lang, with_year=False))
    return f" ({fmt_change(last['price'] / prev['price'] - 1)} {when})"


def card_content(product: str, rows: pd.DataFrame, stale: bool = False) -> dict:
    """Тексты и числа для картинки. stale — на последней неделе торгов не было: серая карточка."""
    last = rows.iloc[-1]
    st = status(last["art_index"])
    extra = round(last["art_index"] * 100)
    content = {"status": "stale" if stale else st, "ok": 100 - extra, "extra": extra}
    for lang in ("uz", "ru"):
        t, n = TEXT[lang], names(product)
        price = {"price": fmt_mln(last["price"]), "high": fmt_mln(last["high"])}
        if stale:
            content[f"meta_{lang}"] = f"{n[lang]} · {t['last_trade'].format(d=fmt_date(last['week'], lang))}"
            content[f"title_{lang}"] = t["stale_title"].format(p=n[f"short_{lang}"])
            content[f"now_{lang}"] = t["last_price"].format(**price)
        else:
            content[f"meta_{lang}"] = f"{n[lang]} · {t['week'].format(d=fmt_date(last['week'], lang))}"
            content[f"title_{lang}"] = t["verdict"][st].format(p=n[f"short_{lang}"])
            content[f"now_{lang}"] = t["now"].format(**price)
        content[f"ok_{lang}"] = t["ok"]
        content[f"extra_{lang}"] = t["extra"]
    key = "stale_status" if stale else None
    content["chip"] = (f"{TEXT['uz'][key]} · {TEXT['ru'][key]}" if key
                       else f"{TEXT['uz']['status'][st]} · {TEXT['ru']['status'][st]}")
    content["split_title"] = f"{TEXT['uz']['split']} · {TEXT['ru']['split']}"
    return content


def caption(product: str, rows: pd.DataFrame, stale: bool = False) -> str:
    """Подпись к картинке: узбекский блок, затем русский. Telegram ограничивает подпись 1024 символами."""
    last = rows.iloc[-1]
    st = status(last["art_index"])
    extra = round(last["art_index"] * 100)
    blocks = []
    for lang in ("uz", "ru"):
        t, n = TEXT[lang], names(product)
        price = {"price": fmt_mln(last["price"]), "high": fmt_mln(last["high"])}
        if stale:
            lines = [
                f"<b>{t['stale_title'].format(p=n[f'short_{lang}'])}</b>",
                t["last_trade"].format(d=fmt_date(last["week"], lang)),
                t["last_price"].format(**price),
            ]
        else:
            lines = [
                f"<b>{t['verdict'][st].format(p=n[f'short_{lang}'])}</b>",
                t["now"].format(**price) + _change(rows, lang),
            ]
        lines.append(t["of100"].format(n=extra) if extra >= 1 else t["of100zero"])
        alert = str(last.get("alert_public") or "").strip()
        if alert and lang == "ru" and not stale:  # причины тревоги конвейер пишет по-русски
            lines.append(f"⚠️ {alert[:1].upper()}{alert[1:]}")
        lines.append(f"<i>{t['disclaimer']}</i>")
        blocks.append("\n".join(lines))
    return "\n\n".join(blocks)


def build_posts(table: pd.DataFrame, posted: dict[str, str], site_url: str | None) -> list[dict]:
    """По посту на каждый товар, у которого есть неопубликованная неделя: картинка, подпись, кнопка."""
    base = (site_url or "").rstrip("/")
    posts = []
    for product, rows, stale in products_to_post(table, posted):
        buttons = []
        if base.startswith("https://"):  # Telegram не принимает в кнопках http://localhost и адреса без https
            label = f"{TEXT['uz']['more']} · {TEXT['ru']['more']} →"
            buttons = [[{"text": label, "url": f"{base}/product/{product}"}]]
        posts.append({
            "product": product,
            "week": rows["week"].iloc[-1].strftime("%Y-%m-%d"),
            "stale": stale,
            "caption": caption(product, rows, stale),
            "card": card_content(product, rows, stale),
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
    return result["result"]["message_id"]


def delete_message(message_id: int, token: str, chat_id: str) -> str | None:
    """Удаляет пост бота. None — удалён; иначе причина (например, пост старше 48 часов или уже удалён вручную)."""
    response = requests.post(f"https://api.telegram.org/bot{token}/deleteMessage",
                             data={"chat_id": chat_id, "message_id": message_id}, timeout=30)
    result = response.json()
    return None if result.get("ok") else result.get("description", str(response.status_code))


def delete_old_posts(state: dict, token: str, chat_id: str) -> int:
    """Удаляет все посты, которые бот запомнил. Те, что удалить нельзя, просто забываются."""
    deleted = 0
    for product, ids in state["messages"].items():
        for message_id in ids:
            problem = delete_message(message_id, token, chat_id)
            if problem:
                print(f"[channel] пост {product} #{message_id} не удалён: {problem}")
            else:
                deleted += 1
    state["messages"] = {}
    return deleted


def run(token: str | None, chat_id: str | None, site_url: str | None,
        dry_run: bool = False, force: bool = False, replace: bool = False) -> int:
    """Публикует посты по товарам с новыми неделями. Возвращает число постов (в dry-run — подготовленных).

    replace=True — для нового запуска сайта по другому адресу: удалить прежние посты бота
    и опубликовать последнюю неделю заново, с кнопками на новый адрес.
    """
    table = load_table("index_table")
    state = load_state()
    send = not dry_run and token and chat_id
    if replace:
        old = sum(len(ids) for ids in state["messages"].values())
        if send:
            print(f"[channel] удалено старых постов: {delete_old_posts(state, token, chat_id)} из {old}")
            save_state(state)
        else:
            print(f"[channel] (без отправки) удалил бы старых постов: {old}")
    posts = build_posts(table, {} if (force or replace) else state["posted"], site_url)
    if not posts:
        print("[channel] новых недель нет — постов не будет")
        return 0
    if not site_url or not site_url.startswith("https://"):
        print("[channel] SITE_URL не задан или не https — посты выйдут без кнопки «Подробнее»")

    if not dry_run and not send:
        print("[channel] нет TELEGRAM_BOT_TOKEN или TELEGRAM_CHANNEL_ID — сохраняю посты для просмотра вместо отправки")
    for post in posts:
        png = draw_card(post["card"])
        if send:
            message_id = send_photo(png, post["caption"], post["buttons"], token, chat_id)
            # после каждого поста: сбой на следующем не задвоит уже отправленные
            state["posted"][post["product"]] = post["week"]
            state["messages"].setdefault(post["product"], []).append(message_id)
            save_state(state)
            print(f"[channel] опубликовано: {post['product']} {post['week']}")
        else:
            PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
            path = PREVIEW_DIR / f"{post['product']}_{post['week']}.png"
            path.write_bytes(png)
            print(f"\n--- {post['product']} ({path}) ---\n{post['caption']}")
            for row in post["buttons"]:
                print("  ".join(f"[{b['text']}]({b['url']})" for b in row))
    return len(posts)
