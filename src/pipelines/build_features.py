"""Пайплайн 4. Недельная таблица для моделей.

недельные цены биржи + сделки за неделю + курсы + мировые цены + события -> паритет -> признаки.
Результат: таблица weekly в data/processed.
"""
import numpy as np
import pandas as pd

from src.config import PRODUCTS, VAT_RATE, WORLD_FFILL_WEEKS
from src.pipelines.external import load_external, to_week
from src.pipelines.storage import load_table, save_table, table_exists


def weekly_deals(deals: pd.DataFrame) -> pd.DataFrame:
    """Сделки (наш ежедневный сбор) -> неделя: продано тонн, число сделок, медианная цена сделки."""
    deals = deals.copy()
    deals["week"] = to_week(deals["date"])
    return deals.groupby(["week", "product"], as_index=False).agg(
        deals_sold_t=("volume_t", "sum"), deals=("price", "size"), deal_price=("price", "median"),
    )


def add_digests(df: pd.DataFrame) -> pd.DataFrame:
    """Недельные сводки биржи (с 2022 года, не каждая неделя): выставлено, продано, покупателей в день."""
    if not table_exists("weekly_digests"):
        return df
    digests = load_table("weekly_digests")[["week", "product", "offered_t", "sold_t", "buyers_per_day"]]
    digests = digests.rename(columns={"buyers_per_day": "buyers"})
    return df.merge(digests, on=["week", "product"], how="left")


def add_weather(df: pd.DataFrame) -> pd.DataFrame:
    """Погода в Ташкенте за неделю: холод = спрос на газ для отопления."""
    from src.config import EXTERNAL_DIR

    path = EXTERNAL_DIR / "weather.csv"
    if not path.exists():
        return df
    weather = pd.read_csv(path, parse_dates=["week"])[["week", "temp_mean", "hdd", "cold_days"]]
    return df.merge(weather, on="week", how="left")


def add_events(df: pd.DataFrame, events: pd.DataFrame) -> pd.DataFrame:
    """export_ban = 1 в неделях, когда действовал запрет экспорта у соседей (data/manual/events.csv)."""
    df = df.copy()
    df["export_ban"] = 0
    for _, event in events.iterrows():
        end = event["end"] if pd.notna(event["end"]) else pd.Timestamp("2100-01-01")
        inside = (df["product"] == event["product"]) & df["week"].between(event["start"], end)
        df.loc[inside, "export_ban"] = 1
    return df


def add_parity(df: pd.DataFrame) -> pd.DataFrame:
    """Импортный паритет, сум/т = (мировая цена + доставка) x (1 + пошлина) x (1 + НДС) x курс."""
    df = df.copy()
    duty = df["product"].map(lambda product: PRODUCTS[product]["duty"])
    usd_per_ton = df["world_price_usd"] + df["transport_usd"]
    df["parity"] = usd_per_ton * (1 + duty) * (1 + VAT_RATE) * df["usd_uzs"]
    return df


def add_features(df: pd.DataFrame) -> pd.DataFrame:
    """Признаки для справедливой цены. Все — внешние, без прошлых цен биржи."""
    df = df.sort_values(["product", "week"]).copy()
    by_product = df.groupby("product")
    for column in ["parity", "usd_uzs", "rub_uzs", "kzt_uzs"]:
        df[f"{column}_chg_4w"] = df[column] / by_product[column].shift(4) - 1
    week_of_year = df["week"].dt.isocalendar().week.astype(float)
    df["week_sin"] = np.sin(2 * np.pi * week_of_year / 52)
    df["week_cos"] = np.cos(2 * np.pi * week_of_year / 52)
    return df


# Цена в 5 раз ниже или выше соседних недель — сбой в истории биржи, а не рынок
# (пшеница 26.08.2024: 120 612 сум/т при ~2,4 млн; АИ-92 06.02.2023: 0,62 млн при ~12,9 млн).
GLITCH_RATIO = 5.0


def drop_price_glitches(df: pd.DataFrame) -> pd.DataFrame:
    """Убирает недели, где цена отличается от медианы двух соседних недель с каждой стороны в GLITCH_RATIO раз."""
    df = df.sort_values(["product", "week"]).copy()

    def neighbours(prices: pd.Series) -> pd.Series:
        before = prices.shift(1).rolling(2, min_periods=1).median()
        after = prices[::-1].shift(1).rolling(2, min_periods=1).median()[::-1]
        return pd.concat([before, after], axis=1).median(axis=1)

    ratio = df["price"] / df.groupby("product")["price"].transform(neighbours)
    glitch = (ratio < 1 / GLITCH_RATIO) | (ratio > GLITCH_RATIO)
    for _, row in df[glitch].iterrows():
        print(f"[features] {row['product']} {row['week']:%Y-%m-%d}: цена {row['price']:,.0f} — сбой в истории биржи, неделя убрана")
    return df[~glitch]


def run() -> pd.DataFrame:
    df = drop_price_glitches(load_table("weekly_quotes"))
    if table_exists("deals"):
        df = df.merge(weekly_deals(load_table("deals")), on=["week", "product"], how="left")
    df = add_digests(df)
    df = add_weather(df)

    external = load_external()
    df = df.merge(external["fx"], on="week", how="left")
    df = df.merge(external["world"], on=["week", "product"], how="left")
    df = df.sort_values(["product", "week"])
    for column in ["world_price_usd", "transport_usd"]:  # месячные ряды выходят с задержкой — см. config
        df[column] = df.groupby("product")[column].ffill(limit=WORLD_FFILL_WEEKS)
    df = add_events(df, external["events"])
    df = add_parity(df)
    df = add_features(df)

    save_table(df, "weekly")
    with_parity = df["parity"].notna().sum()
    print(f"[features] недель: {len(df)}, из них с паритетом: {with_parity}")
    return df
