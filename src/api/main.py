"""REST API для сайта (frontend/) и дашборда: индекс, тревоги, продавцы, карточки «почему».

Запуск:  uvicorn src.api.main:app --reload
Документация: http://127.0.0.1:8000/docs
Формат ответов совпадает с frontend/src/lib/types.ts.
"""
import json
import re
import threading
from concurrent.futures import ThreadPoolExecutor

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from src.config import CARDS_DIR, PRODUCTS, SHARE_DAYS, VAT_RATE
from src.pipelines.storage import load_table, table_exists

app = FastAPI(title="Fair Bazar API")
# Сайт локально и через публичный туннель Cloudflare (адрес *.trycloudflare.com меняется при каждом запуске)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000"],
                   allow_origin_regex=r"https://[a-z0-9-]+\.trycloudflare\.com",
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

CAUSE_NAMES = {
    "запрет_экспорта": "Запрет экспорта у соседей", "ремонт_завода": "Ремонт завода",
    "пошлина": "Пошлины", "мировая_цена": "Мировая цена", "курс": "Курс доллара",
    "потолок_цены": "Потолок цены", "другое": "Другая причина",
}


def _records(df: pd.DataFrame) -> list[dict]:
    """Таблица -> JSON. Даты — как YYYY-MM-DD (так их ждёт сайт)."""
    df = df.copy()
    for column in df.columns:
        if pd.api.types.is_datetime64_any_dtype(df[column]):
            df[column] = df[column].dt.strftime("%Y-%m-%d")
    return json.loads(df.to_json(orient="records", force_ascii=False))


def _check_product(product: str) -> None:
    if product not in PRODUCTS:
        raise HTTPException(404, "Неизвестный товар")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/products")
def products():
    return {key: value["name"] for key, value in PRODUCTS.items()}


def _index_table(method: str) -> pd.DataFrame | None:
    """public — осторожный коридор (сайт, канал); model — чувствительный (ML пошагово, кабинет регулятора).
    Таблицы модели может не быть (старый запуск run_weekly) — тогда None."""
    if method == "public":
        return load_table("index_table")
    if method == "model":
        return load_table("index_table_model") if table_exists("index_table_model") else None
    raise HTTPException(422, "method: public или model")


@app.get("/index/{product}")
def index(product: str, weeks: int = 52, method: str = "public"):
    """Цена, нормальная цена (коридор) и индекс за последние weeks недель.
    method=model — чувствительный коридор для регулятора; товара без ML-модели там нет (пустой список)."""
    _check_product(product)
    table = _index_table(method)
    if table is None:
        return []
    rows = table[table["product"] == product].sort_values("week").tail(weeks)
    return _records(rows)


@app.get("/breakdown/{product}")
def breakdown(product: str, week: str | None = None):
    """«Из чего сложилась цена»: мировая цена -> доставка -> налоги -> наценка рынка -> непонятная часть.
    Всё в сумах за тонну; шаги складываются в цену (если цена не ниже верха нормы)."""
    _check_product(product)
    index_table = load_table("index_table")
    rows = index_table[index_table["product"] == product]
    if week is None:
        if rows.empty:
            raise HTTPException(404, "Нет данных по товару")
        stamp = rows["week"].max()
    else:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", week):
            raise HTTPException(404, "Неделя должна быть в формате YYYY-MM-DD")
        stamp = pd.Timestamp(week)
    row = rows[rows["week"] == stamp]
    weekly = load_table("weekly")
    features = weekly[(weekly["product"] == product) & (weekly["week"] == stamp)]
    if row.empty or features.empty:
        raise HTTPException(404, "Нет данных за эту неделю")
    row, features = row.iloc[0], features.iloc[0]

    price, high, parity = float(row["price"]), float(row["high"]), float(features["parity"])
    mid = float(row["mid"])
    world = float(features["world_price_usd"]) * float(features["usd_uzs"])
    transport = float(features["transport_usd"]) * float(features["usd_uzs"])
    if any(pd.isna(v) for v in (price, mid, high, parity, world, transport)):
        raise HTTPException(404, "Нет данных за эту неделю")
    unexplained = max(0.0, price - high)
    # Обычный недельный объём торгов (медиана по сводкам биржи): чтобы оценить переплату за неделю.
    # Объёмы есть не у всех товаров и не за каждую неделю — тогда None, и сайт показывает только переплату на тонну.
    volumes = weekly.loc[weekly["product"] == product, "sold_t"].dropna() if "sold_t" in weekly else pd.Series(dtype=float)
    typical_week_t = float(volumes.median()) if len(volumes) >= 8 else None
    return {
        "product": product, "week": stamp.strftime("%Y-%m-%d"),
        "price": price, "mid": mid, "high": high, "parity": parity, "unexplained": unexplained,
        "steps": [
            {"key": "world", "value": world},
            {"key": "transport", "value": transport},
            {"key": "taxes", "value": parity - world - transport},  # НДС и пошлина
            {"key": "market", "value": mid - parity},  # обычная наценка рынка (сезон, местные условия); может быть < 0
            {"key": "band", "value": high - mid},  # допустимый разброс: так цена колеблется в обычные недели
            {"key": "unexplained", "value": unexplained},
        ],
        "price_below_norm": price < high,
        "typical_week_t": typical_week_t,  # обычный объём торгов, т/неделю [ОЦЕНКА: медиана сводок]
        # Исходные значения, из которых посчитаны шаги: для блока «Откуда взялись цифры»
        "inputs": {
            "world_usd": float(features["world_price_usd"]),  # мировая цена, $/т
            "transport_usd": float(features["transport_usd"]),  # доставка, $/т (оценка)
            "usd_uzs": float(features["usd_uzs"]),  # курс ЦБ РУз на неделю
            "duty": float(PRODUCTS[product]["duty"]),  # импортная пошлина, доля
            "vat": VAT_RATE,  # НДС, доля
        },
    }


@app.get("/alerts")
def alerts(audience: str = "regulator"):
    """Тревоги последней недели. audience: regulator или public (у public пороги строже).
    Регулятору — по чувствительному коридору (таблица модели); товары без модели — по осторожному."""
    if audience not in ("regulator", "public"):
        raise HTTPException(422, "audience: regulator или public")
    table = load_table("index_table")
    model = _index_table("model") if audience == "regulator" else None
    if model is not None:
        table = pd.concat([model, table[~table["product"].isin(model["product"].unique())]], ignore_index=True)
    latest = table[table["week"] == table["week"].max()]
    return _records(latest[latest[f"alert_{audience}"] != ""])


@app.get("/sellers/{product}")
def seller_flags(product: str):
    """Только для регулятора: доли продавцов и флаги. TODO: закрыть авторизацией перед публикацией."""
    _check_product(product)
    if not table_exists("seller_shares"):
        return {"shares": [], "flags": []}
    shares = load_table("seller_shares")
    flags = load_table("seller_flags") if table_exists("seller_flags") else pd.DataFrame(columns=["product"])
    return {
        "shares": _records(shares[shares["product"] == product]),
        "flags": _records(flags[flags["product"] == product]),
        "since": _lots_since(),
    }


def _lots_since() -> str | None:
    """Дата первого лота, если лотов собрано меньше, чем за SHARE_DAYS дней: доли посчитаны за этот срок, а не за 28 дней."""
    if not table_exists("lots"):
        return None
    dates = load_table("lots")["date"]
    if dates.empty or dates.max() - dates.min() >= pd.Timedelta(days=SHARE_DAYS - 1):
        return None
    return dates.min().date().isoformat()


def _short(text: str, limit: int = 90) -> str:
    """Обрезает цитату по границе слова, чтобы заголовок источника не обрывался на полуслове."""
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0].rstrip(",.;:") + "…"


def _llm_card(card: dict) -> dict:
    """Карточка LLM-агента (src/llm/explainer.py) -> формат сайта."""
    causes = [{
        "cause_ru": f"{CAUSE_NAMES.get(c['kind'], c['kind'])}: {c['quote']}",
        "cause_uz": f"{CAUSE_NAMES.get(c['kind'], c['kind'])}: {c['quote']}",  # TODO: перевод
        "change": "", "explains": c["explains_rise"],
    } for c in card["causes"]]
    sources = [{"title": _short(c["quote"]), "url": c["url"], "date": c["date"]} for c in card["causes"]]
    return {"product": card["product"], "week": card["week"], "verdict": card["verdict"],
            "explanation_ru": card["explanation"],
            # старые карточки (до перехода на Ollama) узбекского текста не имеют
            "explanation_uz": card.get("explanation_uz") or card["explanation"],
            "causes": causes, "sources": sources}


def _auto_card(product: str, week: str) -> dict:
    """Карточка без LLM: причины считаются из данных (мировая цена, курс, запрет экспорта).
    Новости не проверяются — это делает LLM-агент, когда он запущен."""
    index_table = load_table("index_table")
    row = index_table[(index_table["product"] == product) & (index_table["week"] == pd.Timestamp(week))]
    weekly = load_table("weekly")
    features = weekly[(weekly["product"] == product) & (weekly["week"] == pd.Timestamp(week))]
    if row.empty or features.empty:
        raise HTTPException(404, "Нет данных за эту неделю")
    row, features = row.iloc[0], features.iloc[0]

    world, usd = features["parity_chg_4w"], features["usd_uzs_chg_4w"]
    causes = [
        {"cause_ru": "Мировая цена с доставкой за месяц", "cause_uz": "Jahon narxi (yetkazib berish bilan), oy davomida",
         "change": f"{world:+.0%}", "explains": bool(world > 0.03)},
        {"cause_ru": "Курс доллара за месяц", "cause_uz": "Dollar kursi, oy davomida",
         "change": f"{usd:+.0%}", "explains": bool(usd > 0.03)},
        {"cause_ru": "Запрет экспорта у соседей", "cause_uz": "Qo‘shnilarda eksport taqiqi",
         "change": "да" if features["export_ban"] else "нет", "explains": bool(features["export_ban"])},
    ]
    share = round(row["art_index"] * 100)
    price, high = row["price"] / 1e6, row["high"] / 1e6
    if share > 0:
        text = (f"Цена {price:.2f} млн сумов за тонну, нормальная — до {high:.2f} млн. "
                f"Из каждых 100 сумов цены {share} не объясняются мировой ценой, курсом и сезоном.")
        verdict = "есть необъяснённая часть цены"
    else:
        text = f"Цена {price:.2f} млн сумов за тонну — в пределах нормы (до {high:.2f} млн)."
        verdict = "цена в норме"
    text += " Это автоматический расчёт; проверку новостей делает ИИ-агент."
    sources = [{"title": "Биржа UZEX: недельные котировки", "url": "https://uzex.uz/ru/Quote/QuotesDynamics", "date": week}]
    return {"product": product, "week": week, "verdict": verdict, "explanation_ru": text,
            "explanation_uz": text, "causes": causes, "sources": sources}


@app.get("/cards/{product}/{week}")
def card(product: str, week: str):
    """Карточка «почему»: от LLM-агента, если он уже разобрал эту неделю, иначе — автоматическая."""
    _check_product(product)
    path = CARDS_DIR / f"{product}_{week}.json"
    if path.exists():
        return _llm_card(json.loads(path.read_text(encoding="utf-8")))
    return _auto_card(product, week)


class Question(BaseModel):
    question: str
    product: str | None = None
    lang: str = "ru"


@app.post("/ask")
def ask(body: Question):
    """«Спросить ИИ»: mode="llm" — ответила локальная модель (Ollama), mode="auto" — Ollama не запущена."""
    from src.llm.assistant import ask as ask_assistant

    if body.product is not None:
        _check_product(body.product)
    if not body.question.strip():
        raise HTTPException(422, "Пустой вопрос")
    return ask_assistant(body.question[:1000], body.product, body.lang)


# --- Расследование по запросу: ИИ-агент разбирает одну неделю в фоне ---------------------------
# Кэш — сами файлы карточек в CARDS_DIR: есть файл -> агент уже отработал, повторно не запускаем.
_executor = ThreadPoolExecutor(max_workers=1)  # Ollama локальная — по одному заданию за раз
_jobs: dict[tuple[str, str], dict] = {}        # (товар, неделя) -> {"status": ..., "error": ...}
_jobs_lock = threading.Lock()


def _check_week(product: str, week: str) -> None:
    """Неделя — YYYY-MM-DD и есть в таблице индекса по этому товару, иначе 404."""
    _check_product(product)
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", week):
        raise HTTPException(404, "Неделя должна быть в формате YYYY-MM-DD")
    table = load_table("index_table")
    if table[(table["product"] == product) & (table["week"] == pd.Timestamp(week))].empty:
        raise HTTPException(404, "Нет данных за эту неделю")


def _card_path(product: str, week: str):
    return CARDS_DIR / f"{product}_{week}.json"


def _run_job(product: str, week: str) -> None:
    """Выполняется в фоновом потоке. Любая ошибка -> статус failed с короткой причиной."""
    from src.llm import explainer
    from src.llm.client import OllamaUnavailable

    key = (product, week)
    try:
        spike = (pd.Timestamp(week) + pd.Timedelta(days=6)).strftime("%Y-%m-%d")  # как в run_weekly
        explainer.explain_alert(product, week, spike)
        result = {"status": "ready", "error": None}
    except OllamaUnavailable:
        result = {"status": "failed", "error": "Ollama не запущена"}
    except Exception as exc:  # noqa: BLE001 — любую поломку агента показываем пользователю
        result = {"status": "failed", "error": f"Ошибка агента: {str(exc)[:120]}"}
    with _jobs_lock:
        _jobs[key] = result


@app.post("/investigate/{product}/{week}")
def investigate_start(product: str, week: str):
    """Запускает агента на неделю: ready — карточка уже есть, running — уже идёт, started — запущено."""
    _check_week(product, week)
    if _card_path(product, week).exists():
        return {"status": "ready"}
    with _jobs_lock:
        if _jobs.get((product, week), {}).get("status") == "running":
            return {"status": "running"}
        _jobs[(product, week)] = {"status": "running", "error": None}
    _executor.submit(_run_job, product, week)
    return {"status": "started"}


@app.get("/investigate/{product}/{week}")
def investigate_status(product: str, week: str):
    """Статус: none | running | ready | failed (+ error)."""
    _check_week(product, week)
    with _jobs_lock:
        job = _jobs.get((product, week))
    if job and job["status"] in ("running", "failed"):
        return job
    if _card_path(product, week).exists():
        return {"status": "ready", "error": None}
    return {"status": "none", "error": None}
