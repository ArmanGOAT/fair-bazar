"""REST API для сайта (frontend/) и дашборда: индекс, тревоги, продавцы, карточки «почему».

Запуск:  uvicorn src.api.main:app --reload
Документация: http://127.0.0.1:8000/docs
Формат ответов совпадает с frontend/src/lib/types.ts.
"""
import json

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from src.config import CARDS_DIR, PRODUCTS
from src.pipelines.storage import load_table, table_exists

app = FastAPI(title="Fair Bazar API")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000"], allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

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


@app.get("/index/{product}")
def index(product: str, weeks: int = 52):
    """Цена, нормальная цена (коридор) и индекс за последние weeks недель."""
    _check_product(product)
    table = load_table("index_table")
    rows = table[table["product"] == product].sort_values("week").tail(weeks)
    return _records(rows)


@app.get("/alerts")
def alerts(audience: str = "regulator"):
    """Тревоги последней недели. audience: regulator или public (у public пороги строже)."""
    table = load_table("index_table")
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
    }


def _llm_card(card: dict) -> dict:
    """Карточка LLM-агента (src/llm/explainer.py) -> формат сайта."""
    causes = [{
        "cause_ru": f"{CAUSE_NAMES.get(c['kind'], c['kind'])}: {c['quote']}",
        "cause_uz": f"{CAUSE_NAMES.get(c['kind'], c['kind'])}: {c['quote']}",  # TODO: перевод
        "change": "", "explains": c["explains_rise"],
    } for c in card["causes"]]
    sources = [{"title": c["quote"][:80], "url": c["url"], "date": c["date"]} for c in card["causes"]]
    return {"product": card["product"], "week": card["week"], "verdict": card["verdict"], "mode": "llm",
            "explanation_ru": card["explanation"], "explanation_uz": card["explanation"],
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
    return {"product": product, "week": week, "verdict": verdict, "mode": "auto", "explanation_ru": text,
            "explanation_uz": text, "causes": causes, "sources": sources}


class Question(BaseModel):
    product: str
    question: str


@app.post("/ask")
def ask(body: Question):
    """«Спросить ИИ»: ответ по данным Fair Bazar. mode = "llm" (Claude) или "auto" (без ключа API)."""
    from src.llm.assistant import answer

    _check_product(body.product)
    if not body.question.strip() or len(body.question) > 500:
        raise HTTPException(400, "Вопрос пустой или длиннее 500 символов")
    latest = load_table("index_table")
    week = latest[latest["product"] == body.product]["week"].max().strftime("%Y-%m-%d")
    return answer(body.product, body.question, card(body.product, week))


@app.get("/timeline/{product}")
def timeline(product: str, start: str = "2025-09-01", end: str = "2026-02-15"):
    """«Машина времени»: честная история индекса (бэктест — модель знала только прошлое на каждой неделе),
    ранние сигналы, тревоги и действия регулятора за период."""
    from src.config import ALERT_THRESHOLDS, EARLY_WARNING_INDEX, MANUAL_DIR

    _check_product(product)
    df = load_table("backtest")
    df = df[df["product"] == product].sort_values("week").reset_index(drop=True)
    prev = df["art_index"].shift(1).fillna(0)
    alert = ALERT_THRESHOLDS["regulator"]["index"]
    df["early_signal"] = (df["art_index"] >= EARLY_WARNING_INDEX) & (df["art_index"] > prev)
    df["alert"] = (df["art_index"] >= alert) & (prev >= alert)
    df = df[df["week"].between(pd.Timestamp(start), pd.Timestamp(end))]

    actions = pd.read_csv(MANUAL_DIR / "regulator_actions.csv", parse_dates=["date"])
    actions = actions[(actions["product"] == product) & actions["date"].between(pd.Timestamp(start), pd.Timestamp(end))]
    first = df.loc[df["early_signal"], "week"].min()
    return {
        "weeks": _records(df[["week", "price", "low", "mid", "high", "art_index", "early_signal", "alert"]]),
        "regulator_actions": _records(actions[["date", "event_ru", "event_uz"]]),
        "first_signal": None if pd.isna(first) else first.strftime("%Y-%m-%d"),
    }


@app.get("/cards/{product}/{week}")
def card(product: str, week: str):
    """Карточка «почему»: от LLM-агента, если он уже разобрал эту неделю, иначе — автоматическая."""
    _check_product(product)
    path = CARDS_DIR / f"{product}_{week}.json"
    if path.exists():
        return _llm_card(json.loads(path.read_text(encoding="utf-8")))
    return _auto_card(product, week)
