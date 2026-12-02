"""Пайплайн 3. Внешние данные: курсы ЦБ, мировые цены, события (запреты экспорта).

Файлы в data/external (формат — в README, «Контракт данных»):
    fx.csv            week, usd_uzs, rub_uzs, kzt_uzs
    world_prices.csv  week, product, world_price_usd, transport_usd
    events.csv        week, product, export_ban
    news.csv          date, url, title, text
"""
import pandas as pd
import requests

from src.config import EXTERNAL_DIR, USER_AGENT

# TODO [ПРОВЕРИТЬ] формат ответа API ЦБ Узбекистана
CBU_URL = "https://cbu.uz/ru/arkhiv-kursov-valyut/json/{currency}/{day}/"


def fetch_cbu_rate(currency: str, day: str) -> float:
    """Курс валюты к суму на дату (day в формате YYYY-MM-DD)."""
    url = CBU_URL.format(currency=currency, day=day)
    response = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=30)
    response.raise_for_status()
    return float(response.json()[0]["Rate"])


def build_fx(weeks: pd.Series) -> pd.DataFrame:
    """Курсы USD, RUB, KZT на каждый понедельник. Медленно: по запросу на дату и валюту."""
    rows = []
    for week in weeks:
        day = week.strftime("%Y-%m-%d")
        rows.append({
            "week": week,
            "usd_uzs": fetch_cbu_rate("USD", day),
            "rub_uzs": fetch_cbu_rate("RUB", day),
            "kzt_uzs": fetch_cbu_rate("KZT", day),
        })
    return pd.DataFrame(rows)


def load_external() -> dict[str, pd.DataFrame]:
    """Читает внешние таблицы из data/external."""
    fx = pd.read_csv(EXTERNAL_DIR / "fx.csv", parse_dates=["week"])
    world = pd.read_csv(EXTERNAL_DIR / "world_prices.csv", parse_dates=["week"])
    events = pd.read_csv(EXTERNAL_DIR / "events.csv", parse_dates=["week"])
    return {"fx": fx, "world": world, "events": events}
