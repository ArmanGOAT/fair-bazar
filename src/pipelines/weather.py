"""Погода в Ташкенте: суточные температуры -> недельные признаки.

Источник: Open-Meteo Archive API (открытый, без ключа).
Результат: data/external/weather.csv (не в git), одна строка на неделю.
Колонки: week, temp_mean, temp_min, hdd, cold_days.
"""
from datetime import date, timedelta

import pandas as pd
import requests

from src.config import EXTERNAL_DIR, USER_AGENT

API_URL = "https://archive-api.open-meteo.com/v1/archive"
PARAMS = {
    "latitude": 41.31,
    "longitude": 69.28,
    "start_date": "2017-01-01",
    "timezone": "Asia/Tashkent",
    "daily": "temperature_2m_mean,temperature_2m_min",
}
HDD_BASE = 18  # базовая температура отопительного сезона, °C
PATH = EXTERNAL_DIR / "weather.csv"


def download_daily() -> pd.DataFrame:
    """Скачивает суточные данные с 2017-01-01 по вчера."""
    yesterday = date.today() - timedelta(days=1)
    params = {**PARAMS, "end_date": yesterday.isoformat()}
    response = requests.get(API_URL, params=params, headers={"User-Agent": USER_AGENT}, timeout=120)
    response.raise_for_status()
    daily = response.json()["daily"]
    return pd.DataFrame({
        "date": daily["time"],
        "mean": daily["temperature_2m_mean"],
        "min": daily["temperature_2m_min"],
    })


def to_weekly(daily: pd.DataFrame) -> pd.DataFrame:
    """Суточные данные -> недели (понедельник недели) с признаками для моделей."""
    daily = daily.copy()
    daily["week"] = pd.to_datetime(daily["date"]).dt.to_period("W-SUN").dt.start_time
    daily["hdd"] = (HDD_BASE - daily["mean"]).clip(lower=0)  # градусо-дни отопления
    daily["cold"] = (daily["mean"] < 0).astype(int)
    return daily.groupby("week", as_index=False).agg(
        temp_mean=("mean", "mean"),
        temp_min=("min", "min"),
        hdd=("hdd", "sum"),
        cold_days=("cold", "sum"),
    )


def update_weather() -> pd.DataFrame:
    """Скачивает погоду, считает недельные признаки, сохраняет в data/external/weather.csv."""
    weekly = to_weekly(download_daily())
    EXTERNAL_DIR.mkdir(parents=True, exist_ok=True)
    weekly.to_csv(PATH, index=False)
    print(f"[weather] недель: {len(weekly)}, до {weekly['week'].max().date()}")
    return weekly


def load_weather() -> pd.DataFrame:
    """Читает недельную погоду из data/external/weather.csv."""
    return pd.read_csv(PATH, parse_dates=["week"])


if __name__ == "__main__":
    update_weather()
