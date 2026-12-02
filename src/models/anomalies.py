"""Модель C. Поиск аномалий без учителя: поведение рынка и продавцов.

Уровень 1 — рынок за неделю (есть история): выставлено, доля проданного, покупатели.
Уровень 2 — продавцы за день (своя история с момента запуска сбора).
"""
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

# Сводки биржи бывают не каждую неделю, поэтому «норму» для них считаем по длинному окну (52 строки)
MARKET_FEATURES = ["offered_vs_norm", "sold_share", "buyers_vs_norm", "deals_vs_norm", "price_chg"]
SELLER_FEATURES = ["start_gap", "volume_vs_own", "sync_share"]


def _vs_rolling_median(series: pd.Series, window: int, min_periods: int | None = None) -> pd.Series:
    """Значение относительно медианы прошлых недель (без текущей): +0.2 = на 20% выше нормы."""
    past_median = series.rolling(window, min_periods=min_periods or window // 2).median().shift(1)
    return series / past_median - 1


def market_features(weekly: pd.DataFrame) -> pd.DataFrame:
    """Признаки рынка за неделю. Считаются только из тех данных, что уже есть (остальные — пусто)."""
    df = weekly.sort_values(["product", "week"]).copy()
    by_product = df.groupby("product")
    sources = {"offered_vs_norm": "offered_t", "buyers_vs_norm": "buyers", "deals_vs_norm": "deals"}
    for feature, column in sources.items():
        if column in df:
            df[feature] = by_product[column].transform(lambda s: _vs_rolling_median(s, 52, min_periods=4))
    if "sold_t" in df and "offered_t" in df:
        df["sold_share"] = df["sold_t"] / df["offered_t"]
    df["price_chg"] = df["price"] / by_product["price"].shift(1) - 1
    for feature in MARKET_FEATURES:
        if feature not in df:
            df[feature] = np.nan
    return df


def usable_features(df: pd.DataFrame, min_rows: int = 30) -> list[str]:
    """Признаки, по которым накоплено хотя бы min_rows недель. Нужно минимум 2, иначе модель бесполезна."""
    return [feature for feature in MARKET_FEATURES if df[feature].notna().sum() >= min_rows]


def effective_supply(lots: pd.DataFrame, deals: pd.DataFrame) -> pd.DataFrame:
    """Эффективное предложение: объём лотов со стартом не выше максимальной цены сделок дня.

    Лот со стартом выше всех сделок дня точно не продан [ПРОВЕРИТЬ правило торгов].
    hidden_share = 1 - эффективное / формальное — доля «фиктивного» предложения.
    """
    max_deal = deals.groupby(["date", "product"], as_index=False)["price"].max()
    max_deal = max_deal.rename(columns={"price": "max_deal_price"})
    df = lots.merge(max_deal, on=["date", "product"], how="left")
    df["effective_t"] = np.where(df["start_price"] <= df["max_deal_price"], df["volume_t"], 0.0)
    result = df.groupby(["date", "product"], as_index=False).agg(
        formal_t=("volume_t", "sum"), effective_t=("effective_t", "sum"),
    )
    result["hidden_share"] = 1 - result["effective_t"] / result["formal_t"]
    return result


def seller_features(lots: pd.DataFrame, deals: pd.DataFrame) -> pd.DataFrame:
    """Признаки продавца за день: разрыв старта, объём против своей нормы, синхронность."""
    daily = lots.groupby(["date", "product", "seller"], as_index=False).agg(
        start_price=("start_price", "mean"), volume_t=("volume_t", "sum"),
    )
    deal_daily = deals.groupby(["date", "product"], as_index=False)["price"].median().sort_values("date")
    deal_daily["deal_median_5d"] = deal_daily.groupby("product")["price"].transform(
        lambda s: s.rolling(5, min_periods=1).median().shift(1)
    )
    daily = daily.merge(deal_daily[["date", "product", "deal_median_5d"]], on=["date", "product"], how="left")
    daily["start_gap"] = daily["start_price"] / daily["deal_median_5d"] - 1

    daily = daily.sort_values("date")
    by_seller = daily.groupby(["product", "seller"])
    daily["volume_vs_own"] = by_seller["volume_t"].transform(lambda s: _vs_rolling_median(s, 10))
    daily["start_prev"] = by_seller["start_price"].shift(1)
    daily["raised_start"] = daily["start_price"] >= daily["start_prev"] * 1.05
    daily["sync_share"] = daily.groupby(["date", "product"])["raised_start"].transform("mean")
    return daily


def robust_zscore(values: pd.Series) -> pd.Series:
    median = values.median()
    mad = (values - median).abs().median()
    return (values - median) / (1.4826 * mad + 1e-9)


def zscore_score(df: pd.DataFrame, columns: list[str]) -> pd.Series:
    """Бейзлайн: средний |z| по признакам. Чем больше, тем страннее неделя."""
    z = pd.DataFrame({column: robust_zscore(df[column]).abs() for column in columns})
    return z.mean(axis=1)


def fit_isolation_forest(train: pd.DataFrame, columns: list[str]) -> IsolationForest:
    model = IsolationForest(n_estimators=200, random_state=42)
    model.fit(train[columns].fillna(0))
    return model


def anomaly_score(model: IsolationForest, df: pd.DataFrame, columns: list[str]) -> np.ndarray:
    """Чем больше, тем страннее (знак перевёрнут относительно sklearn)."""
    return -model.score_samples(df[columns].fillna(0))
