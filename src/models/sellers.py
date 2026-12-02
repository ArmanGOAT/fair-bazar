"""Проверки продавцов: насколько продавец крупный и выполнил ли он обязанность продавать.

Логика (см. docs/models-and-competition.md):
- мелкий продавец поднял цену в одиночку — норма, флага нет;
- крупный продавец поднял цену — флаг «крупный продавец»;
- многие подняли цену в один день — флаг «синхронный рост»;
- продавец обязан выставлять товар (например, мука из госзерна), но не выставил
  или выставил по цене, по которой не покупают, — флаг, даже если он один.

Флаги — это сигналы для регулятора, а не обвинения. Публично продавцы не называются.
"""
import pandas as pd

from src.config import (
    DOMINANT_SHARE, EXTERNAL_DIR, OBLIGATION_DAYS, SHARE_DAYS, START_GAP_FLAG, SYNC_FLAG,
)
from src.pipelines.lot_names import normalize

FLAG_COLUMNS = ["date", "product", "seller", "flag", "details"]


def seller_shares(lots: pd.DataFrame, days: int = SHARE_DAYS) -> pd.DataFrame:
    """Доля каждого продавца в выставленном объёме товара за последние days дней."""
    end = lots["date"].max()
    recent = lots[lots["date"] > end - pd.Timedelta(days=days)]
    shares = recent.groupby(["product", "seller"], as_index=False)["volume_t"].sum()
    shares = shares.rename(columns={"volume_t": "offered_t"})
    shares["share"] = shares["offered_t"] / shares.groupby("product")["offered_t"].transform("sum")
    return shares.sort_values(["product", "share"], ascending=[True, False])


def price_flags(features: pd.DataFrame, shares: pd.DataFrame) -> pd.DataFrame:
    """Флаги по ценам за последний день. features — результат anomalies.seller_features()."""
    last_day = features[features["date"] == features["date"].max()]
    df = last_day.merge(shares[["product", "seller", "share"]], on=["product", "seller"], how="left")
    df["share"] = df["share"].fillna(0)

    rows = []
    for _, row in df.iterrows():
        if pd.isna(row["start_gap"]) or row["start_gap"] < START_GAP_FLAG:
            continue  # цену не поднимал
        if row["share"] >= DOMINANT_SHARE:
            rows.append([row["date"], row["product"], row["seller"], "крупный_продавец",
                         f"старт на {row['start_gap']:.0%} выше сделок, доля рынка {row['share']:.0%}"])
        if row["sync_share"] >= SYNC_FLAG:
            rows.append([row["date"], row["product"], row["seller"], "синхронный_рост",
                         f"в этот день цену подняли {row['sync_share']:.0%} продавцов"])
        # мелкий продавец в одиночку — норма, флага нет
    return pd.DataFrame(rows, columns=FLAG_COLUMNS)


def load_obligated() -> pd.DataFrame:
    """Список продавцов, обязанных выставлять товар: data/external/obligated_sellers.csv.

    Колонки: product, seller, note. TODO: заполнить по реальным решениям правительства и Комитета.
    """
    path = EXTERNAL_DIR / "obligated_sellers.csv"
    if not path.exists():
        return pd.DataFrame(columns=["product", "seller", "note"])
    return pd.read_csv(path)


def obligation_flags(lots: pd.DataFrame, deals: pd.DataFrame, obligated: pd.DataFrame,
                     days: int = OBLIGATION_DAYS) -> pd.DataFrame:
    """Для обязанных продавцов: не выставил товар за days дней или выставил по нереальной цене."""
    end = lots["date"].max()
    recent_lots = lots[lots["date"] > end - pd.Timedelta(days=days)].copy()
    recent_deals = deals[deals["date"] > end - pd.Timedelta(days=days)]
    max_deal = recent_deals.groupby("product")["price"].max()
    recent_lots["seller_key"] = recent_lots["seller"].map(normalize)

    rows = []
    for _, item in obligated.iterrows():
        # «Мельница-2» найдёт и «ООО «Мельница-2»», и «Melnitsa-2 MChJ»
        key = normalize(item["seller"])
        mine = recent_lots[(recent_lots["product"] == item["product"])
                           & recent_lots["seller_key"].str.contains(key, regex=False)]
        if mine.empty:
            rows.append([end, item["product"], item["seller"], "не_выставил",
                         f"обязан продавать, но не выставил товар за {days} дней"])
            continue
        if item["product"] not in max_deal:
            continue  # сделок не было — не с чем сравнить
        real = mine.loc[mine["start_price"] <= max_deal[item["product"]], "volume_t"].sum()
        real_share = real / mine["volume_t"].sum()
        if real_share < 0.5:
            rows.append([end, item["product"], item["seller"], "нереальная_цена",
                         f"только {real_share:.0%} объёма выставлено по цене, по которой покупают"])
    return pd.DataFrame(rows, columns=FLAG_COLUMNS)
