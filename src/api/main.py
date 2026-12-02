"""REST API: индекс, тревоги, карточки LLM.

Запуск:  uvicorn src.api.main:app --reload
Документация: http://127.0.0.1:8000/docs
"""
import json

import pandas as pd
from fastapi import FastAPI, HTTPException

from src.config import CARDS_DIR, PRODUCTS
from src.pipelines.storage import load_table

app = FastAPI(title="Fair Bazar API")


def _records(df: pd.DataFrame) -> list[dict]:
    return json.loads(df.to_json(orient="records", date_format="iso", force_ascii=False))


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/products")
def products():
    return {key: value["name"] for key, value in PRODUCTS.items()}


@app.get("/index/{product}")
def index(product: str, weeks: int = 52):
    """Цена, справедливый коридор и индекс за последние weeks недель."""
    if product not in PRODUCTS:
        raise HTTPException(404, "Неизвестный товар")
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
    """Только для регулятора: доли продавцов и флаги (крупный продавец, синхронный рост, обязанность)."""
    shares = load_table("seller_shares")
    flags = load_table("seller_flags")
    return {
        "shares": _records(shares[shares["product"] == product]),
        "flags": _records(flags[flags["product"] == product]),
    }


@app.get("/cards/{product}/{week}")
def card(product: str, week: str):
    path = CARDS_DIR / f"{product}_{week}.json"
    if not path.exists():
        raise HTTPException(404, "Карточки нет")
    return json.loads(path.read_text(encoding="utf-8"))
