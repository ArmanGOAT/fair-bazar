"""Пайплайн: недельные дайджесты uzex.uz -> таблица weekly_digests. Без LLM: только regex и pandas.

    uzex.uz/News?page=N           -> список slug'ов (берём те, где есть "digest")
    uzex.uz/ru/News/<slug>        -> data/raw/digests/<slug>.html  (кэш, повторно не скачиваем)
    digests/*.html                -> weekly_digests (week, product, offered_t, sold_t, sold_share,
                                     buyers_per_day, price_from, price_to)

В каждом дайджесте ~3 товара, они меняются от недели к неделе. Цены — в сумах за тонну
(на сайте они в «тыс. сумов», переводим). robots.txt разрешает /News и /ru/News/<slug>;
не чаще ~1 запроса в секунду.
"""
import html as html_lib
import re
import time
from datetime import datetime, timedelta
from pathlib import Path

import pandas as pd
import requests

from src.config import RAW_DIR, USER_AGENT
from src.pipelines.storage import save_table

DIGEST_DIR = RAW_DIR / "digests"
SLUGS_FILE = DIGEST_DIR / "_slugs.txt"   # список slug'ов, чтобы не обходить 90+ страниц при каждом запуске
LIST_URL = "https://uzex.uz/News?page={page}&limit=6&status=1"
ARTICLE_URL = "https://uzex.uz/ru/News/{slug}"
PAUSE_S = 1.1
SLUGS_MAX_AGE_S = 24 * 3600

MONTHS = {
    "январ": 1, "феврал": 2, "март": 3, "апрел": 4, "ма": 5, "июн": 6, "июл": 7, "август": 8,
    "сентябр": 9, "октябр": 10, "ноябр": 11, "декабр": 12,
    "january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6, "july": 7,
    "august": 8, "september": 9, "october": 10, "november": 11, "december": 12,
}
MONTH_RE = (r"(?:январ\w*|феврал\w*|март\w*|апрел\w*|ма[яй]\w*|июн\w*|июл\w*|август\w*|сентябр\w*|октябр\w*"
            r"|ноябр\w*|декабр\w*|january|february|march|april|may|june|july|august|september|october"
            r"|november|december)")
# Число: «6 292,0», «21 294,0» (пробелы и неразрывные пробелы — разделители тысяч, запятая — десятичная)
NUM = r"(\d+(?:[   ]\d{3})*(?:[,.]\d+)?)"

_session = requests.Session()
_session.headers["User-Agent"] = USER_AGENT


# ---------- Загрузка ----------
def _get(url: str) -> str:
    resp = _session.get(url, timeout=30)
    resp.raise_for_status()
    return resp.text


def list_digest_slugs(max_pages: int = 100) -> list[str]:
    """Обходит страницы /News?page=N, пока на странице есть ссылки на новости. Возвращает slug'и с «digest»."""
    slugs: list[str] = []
    for page in range(1, max_pages + 1):
        text = _get(LIST_URL.format(page=page))
        found = re.findall(r'href="/(?:[a-z]{2}/)?News/([^"/?#]+)"', text)
        found = [s for s in found if s != "NewsDetails"]
        if not found:
            break
        slugs += [s for s in found if "digest" in s.lower()]
        time.sleep(PAUSE_S)
    return list(dict.fromkeys(slugs))


def _cached_slugs() -> list[str]:
    """Список slug'ов из кэша на сутки, иначе обходим сайт заново."""
    if SLUGS_FILE.exists() and time.time() - SLUGS_FILE.stat().st_mtime < SLUGS_MAX_AGE_S:
        return SLUGS_FILE.read_text(encoding="utf-8").split()
    slugs = list_digest_slugs()
    DIGEST_DIR.mkdir(parents=True, exist_ok=True)
    SLUGS_FILE.write_text("\n".join(slugs), encoding="utf-8")
    return slugs


def fetch_digests() -> list[Path]:
    """Скачивает недостающие статьи в data/raw/digests/<slug>.html. Возвращает пути всех статей в кэше."""
    DIGEST_DIR.mkdir(parents=True, exist_ok=True)
    slugs = _cached_slugs()
    missing = [s for s in slugs if not (DIGEST_DIR / f"{s}.html").exists()]
    print(f"Дайджестов на сайте: {len(slugs)}, скачать: {len(missing)}", flush=True)
    for i, slug in enumerate(missing, 1):
        try:
            (DIGEST_DIR / f"{slug}.html").write_text(_get(ARTICLE_URL.format(slug=slug)), encoding="utf-8")
        except requests.RequestException as e:
            print(f"  ! {slug}: {e}", flush=True)
        if i % 25 == 0:
            print(f"  скачано {i}/{len(missing)}", flush=True)
        time.sleep(PAUSE_S)
    return [DIGEST_DIR / f"{s}.html" for s in slugs if (DIGEST_DIR / f"{s}.html").exists()]


# ---------- Разбор ----------
def _to_float(s: str | None) -> float | None:
    """'6 292,0' -> 6292.0 (пробелы, неразрывные пробелы, десятичная запятая)."""
    if s is None:
        return None
    return float(re.sub(r"[   ]", "", s).replace(",", "."))


def _month(name: str) -> int:
    name = name.lower()
    return next(n for stem, n in MONTHS.items() if name.startswith(stem))


def _body_lines(html: str) -> list[str]:
    """Текст статьи (между «Версия для печати» и «Источник») по абзацам."""
    start = html.find("Версия для печати")
    body = html[start:] if start >= 0 else html
    end = body.find("Источник")
    body = body[:end] if end >= 0 else body
    body = re.sub(r"</p>|</div>|<br\s*/?>", "\n", body)
    text = html_lib.unescape(re.sub(r"<[^>]+>", "", body)).replace(" ", " ")
    return [re.sub(r"[ \t]+", " ", ln).strip() for ln in text.split("\n") if ln.strip()]


def _title(html: str) -> str:
    m = re.search(r"<title>(.*?)</title>", html, re.S)
    return html_lib.unescape(m.group(1)).split("|")[0].strip() if m else ""


def _find_period(text: str) -> tuple[int, int, int | None, int] | None:
    """Первый период в тексте -> (день начала, месяц начала, год или None, месяц конца)."""
    dash = r"\s*[–—-]\s*"
    patterns = [
        # «24 января – 30 января», «4-10 march», «с 24 января по 30 января»
        (rf"(\d{{1,2}})\s*({MONTH_RE})?(?:\s*20\d\d(?:\s*года)?)?(?:{dash}|\s+по\s+)(\d{{1,2}})\s*({MONTH_RE})", ("d1", "m1", "d2", "m2")),
        # «January 24 - January 30», «October 14-20»
        (rf"({MONTH_RE})\s*(\d{{1,2}})(?:{dash}|\s+по\s+)({MONTH_RE})?\s*(\d{{1,2}})", ("m1", "d1", "m2", "d2")),
    ]
    for pattern, order in patterns:
        m = re.search(pattern, text, re.I)
        if not m:
            continue
        g = dict(zip(order, m.groups()))
        m2 = g["m2"] or g["m1"]
        m1 = g["m1"] or g["m2"]
        year = re.search(r"\b(20\d\d)\b", text[m.end():m.end() + 12])
        return int(g["d1"]), _month(m1), int(year.group(1)) if year else None, _month(m2)
    return None


def parse_week(html: str) -> pd.Timestamp | None:
    """Понедельник недели, с которой начинается период дайджеста. Год: заголовок -> дата публикации -> текст."""
    title = _title(html)
    lines = _body_lines(html)
    period = _find_period(title) or _find_period(" ".join(lines[:6]))
    if period is None:
        return None
    day, month, year, end_month = period
    if year is None:
        year = next((int(y) for y in re.findall(r"\b(20\d\d)\b", title)), None)
    # год из заголовка вида «28 декабря – 3 января 2022» относится к концу периода
    shift = year is not None and month > end_month
    if year is None:
        pub = re.search(r"<strong>\s*(\d{1,2})\s*</strong>\s*<span>\s*(\d{2})\.(20\d\d)\s*</span>", html)
        if pub:
            year = int(pub.group(3))
            shift = month > int(pub.group(2))  # публикация в январе, а период начался в декабре
    if year is None:
        years = re.findall(r"\b(20\d\d)\b", " ".join(lines))
        if not years:
            return None
        year = int(years[0])
    try:
        start = datetime(year - 1 if shift else year, month, day)
    except ValueError:
        return None
    return pd.Timestamp(start - timedelta(days=start.weekday()))


def _product_of(heading: str) -> str | None:
    h = heading.lower()
    if "сжиженн" in h and "газ" in h:
        return "propane"
    if re.search(r"\bмук", h) and not re.search(r"кукуруз|ржан|рис", h):
        return "flour"
    if re.search(r"(аи|ai|а)[\s-]*92", h):
        return "ai92"
    if re.search(r"\bпшениц", h):  # «мука пшеничная» сюда не попадает: «пшенич» ≠ «пшениц»
        return "wheat"
    if re.search(r"\bсахар", h) and not re.search(r"трост|спирт", h):
        return "sugar"
    if re.search(r"\bкарбамид", h):
        return "urea"
    if re.search(r"\bселитр", h):
        return "nitrate"
    if re.search(r"\bаммофос", h):
        return "ammophos"
    if re.search(r"хлористый калий|калий хлорист", h):
        return "potash"
    if re.search(r"\bмед[ьи]\b|катодн", h):
        return "copper"
    if re.search(r"\bячмен", h):
        return "barley"
    if re.search(r"сульфат аммони", h):
        return "amsulfate"
    if re.search(r"суперфосфат", h):
        return "superphosphate"
    if re.search(r"\bмазут", h):
        return "fueloil"
    if re.search(r"\bкеросин", h):
        return "kerosene"
    if re.search(r"нефт", h):
        return "crude"
    return None


def _sections(lines: list[str]) -> dict[str, str]:
    """Режет текст на разделы по заголовкам (короткие строки без точки) и оставляет нужные товары."""
    out: dict[str, str] = {}
    current = None
    for ln in lines:
        if len(ln) < 70 and not ln.endswith((".", ":", ";")):
            current = _product_of(ln)
            if current and current not in out:
                out[current] = ""
            else:
                current = None  # другой товар или повтор раздела: не смешиваем с первым
        elif current:
            out[current] += ln + "\n"
    if not out:
        # запасной вариант: заголовка нет, абзац начинается со слов о товаре
        for ln in lines:
            product = _product_of(ln[:60])
            if product and product not in out:
                out[product] = ln
    return out


def _parse_section(text: str) -> dict:
    """Числа одного товара. Работает только по тексту своего раздела, поэтому числа не «перетекают»."""
    offered = re.search(rf"выставлен\w*[^.\d]{{0,40}}?{NUM}\s*тонн", text)
    sold = re.search(rf"реализован\w*\s+{NUM}\s*тонн", text)
    share = re.search(rf"или\s+{NUM}\s*%", text)
    buyers = re.search(rf"{NUM}\s*покупател", text)
    price = re.search(rf"\bс\s+{NUM}\s*(тыс)?\.?\s*сум\w*\s+до\s+{NUM}\s*(тыс)?", text)
    rec = {
        "offered_t": _to_float(offered.group(1)) if offered else None,
        "sold_t": _to_float(sold.group(1)) if sold else None,
        "sold_share": _to_float(share.group(1)) / 100 if share else None,
        "buyers_per_day": _to_float(buyers.group(1)) if buyers else None,
        "price_from": None,
        "price_to": None,
    }
    if re.search(r"реализован\w*\s+весь\s+объ[её]м", text):
        rec["sold_share"] = 1.0
        if rec["sold_t"] is None:
            rec["sold_t"] = rec["offered_t"]
    if rec["sold_share"] is None and rec["sold_t"] is not None and rec["offered_t"]:
        rec["sold_share"] = round(rec["sold_t"] / rec["offered_t"], 4)
    if price:
        mult = 1000 if price.group(2) or price.group(4) else 1
        rec["price_from"] = _to_float(price.group(1)) * mult
        rec["price_to"] = _to_float(price.group(3)) * mult
    return rec


def parse_digest(html: str) -> list[dict]:
    """HTML статьи -> по одной записи на товар: week, product, offered_t, sold_t, sold_share,
    buyers_per_day, price_from, price_to (сумов за тонну). Нет недели или товаров -> пустой список."""
    week = parse_week(html)
    if week is None:
        return []
    rows = []
    for product, text in _sections(_body_lines(html)).items():
        rec = _parse_section(text)
        if any(v is not None for v in rec.values()):
            rows.append({"week": week, "product": product, **rec})
    return rows


# ---------- Запуск ----------
def run() -> pd.DataFrame:
    """Скачивает недостающее, разбирает весь кэш, сохраняет таблицу weekly_digests."""
    paths = fetch_digests()
    rows, no_week = [], []
    for path in paths:
        text = path.read_text(encoding="utf-8")
        if parse_week(text) is None:
            no_week.append(path.stem)
        rows += parse_digest(text)
    columns = ["week", "product", "offered_t", "sold_t", "sold_share", "buyers_per_day", "price_from", "price_to"]
    df = pd.DataFrame(rows, columns=columns).drop_duplicates(["week", "product"])
    df = df.sort_values(["product", "week"]).reset_index(drop=True)
    save_table(df, "weekly_digests")

    print(f"\nweekly_digests: {len(df)} строк из {len(paths)} статей; без даты недели: {len(no_week)}")
    for slug in no_week[:10]:
        print("  нет недели:", slug)
    if len(df):
        print(df["product"].value_counts().to_string())
        print(f"Недели: {df['week'].min().date()} .. {df['week'].max().date()}")
        print("Доля заполненных:")
        print(df.drop(columns=["week", "product"]).notna().mean().round(2).to_string())
    return df


if __name__ == "__main__":
    run()
