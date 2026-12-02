"""Пайплайн 4. Недельная таблица для моделей.

weekly_prices (биржа) + курсы + мировые цены + события -> импортный паритет -> признаки.
Результат: таблица weekly в data/processed.
"""
import numpy as np
import pandas as pd

from src.config import PRODUCTS, VAT_RATE
from src.pipelines.external import load_external
from src.pipelines.storage import load_table, save_table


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

    # Изменение за 4 недели: цена доходит до биржи с запаздыванием
    for column in ["parity", "usd_uzs", "rub_uzs", "kzt_uzs"]:
        df[f"{column}_chg_4w"] = df[column] / by_product[column].shift(4) - 1

    # Сезон: неделя года на круге (52-я неделя рядом с 1-й)
    week_of_year = df["week"].dt.isocalendar().week.astype(float)
    df["week_sin"] = np.sin(2 * np.pi * week_of_year / 52)
    df["week_cos"] = np.cos(2 * np.pi * week_of_year / 52)
    return df


def run() -> pd.DataFrame:
    prices = load_table("weekly_prices")
    external = load_external()

    df = prices.merge(external["fx"], on="week", how="left")
    df = df.merge(external["world"], on=["week", "product"], how="left")
    df = df.merge(external["events"], on=["week", "product"], how="left")
    df["export_ban"] = df["export_ban"].fillna(0).astype(int)

    df = add_parity(df)
    df = add_features(df)
    save_table(df, "weekly")
    print(f"[features] недель: {len(df)}, товаров: {df['product'].nunique()}")
    return df
