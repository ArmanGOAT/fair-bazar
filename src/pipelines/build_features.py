"""Пайплайн 4. Недельная таблица для моделей.

недельные цены биржи + сделки за неделю + курсы + мировые цены + события -> паритет -> признаки.
Результат: таблица weekly в data/processed.
"""
import numpy as np
import pandas as pd

from src.config import PRODUCTS, VAT_RATE
from src.pipelines.external import load_external, to_week
from src.pipelines.storage import load_table, save_table, table_exists


def weekly_deals(deals: pd.DataFrame) -> pd.DataFrame:
    """Сделки -> неделя: продано тонн, число сделок, медианная цена сделки."""
    deals = deals.copy()
    deals["week"] = to_week(deals["date"])
    return deals.groupby(["week", "product"], as_index=False).agg(
        sold_t=("volume_t", "sum"), deals=("price", "size"), deal_price=("price", "median"),
    )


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


def run() -> pd.DataFrame:
    df = load_table("weekly_quotes")
    if table_exists("deals"):
        df = df.merge(weekly_deals(load_table("deals")), on=["week", "product"], how="left")

    external = load_external()
    df = df.merge(external["fx"], on="week", how="left")
    df = df.merge(external["world"], on=["week", "product"], how="left")
    df = add_events(df, external["events"])
    df = add_parity(df)
    df = add_features(df)

    save_table(df, "weekly")
    with_parity = df["parity"].notna().sum()
    print(f"[features] недель: {len(df)}, из них с паритетом: {with_parity}")
    return df
