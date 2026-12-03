"""Раннее предупреждение: будет ли ИНДЕКС искусственной цены на следующей неделе >= 5%.

Заменяет старый прогноз только по цене. Признаки — только то, что известно на неделе t:
сам индекс и его изменение, поведение рынка (заявки, продажи, покупатели), погода, сезон.
Метка — взгляд на неделю t+1 (в признаки она не попадает).
"""
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score

from src.evaluation import metrics
from src.models import anomalies

ALERT_INDEX = 0.05
MAX_GAP_DAYS = 14  # следующая строка дальше двух недель — это уже не «следующая неделя»
START = "2021-01-01"
STARTS = {"flour": "2023-01-01"}  # у муки мало недель с паритетом: с 2021 года коридору не хватает истории
PRODUCT_CODES = {"propane": 0, "ai92": 1, "flour": 2, "wheat": 3, "sugar": 4, "urea": 5, "nitrate": 6, "ammophos": 7, "potash": 8, "copper": 9, "barley": 10, "amsulfate": 11, "superphosphate": 12, "fueloil": 13, "kerosene": 14, "crude": 15}

FEATURES = [
    "art_index", "index_chg", "price_chg", "offered_vs_norm", "sold_share", "buyers_vs_norm",
    "temp_mean", "hdd", "week_sin", "week_cos", "parity_chg_4w", "product_code",
]
BASELINE_FEATURES = ["art_index"]  # «только текущий индекс»: проверяем, что дают остальные признаки


def build_dataset(backtests: dict[str, pd.DataFrame], weekly: pd.DataFrame) -> pd.DataFrame:
    """Таблица (неделя, товар) с признаками недели t и меткой alert_next (строки без следующей недели убраны)."""
    df = _features(backtests, weekly)
    by_product = df.groupby("product")
    next_index = by_product["art_index"].shift(-1)
    next_gap = (by_product["week"].shift(-1) - df["week"]).dt.days
    # art_index бывает пустым в начале бэктеста нового товара (коридору не хватает истории) — такие недели не берём
    valid = df["art_index"].notna() & next_index.notna() & (next_gap <= MAX_GAP_DAYS)
    df["alert_next"] = (next_index >= ALERT_INDEX).astype(int)
    return df[valid].reset_index(drop=True)


def _features(backtests: dict[str, pd.DataFrame], weekly: pd.DataFrame) -> pd.DataFrame:
    """Признаки без метки. Все значения относятся к неделе t или раньше."""
    market = anomalies.market_features(weekly)
    parts = []
    for product, backtest in backtests.items():
        index = backtest[["week", "art_index"]].assign(product=product)
        part = index.merge(market, on=["week", "product"], how="left").sort_values("week")
        part["index_chg"] = part["art_index"].diff()
        parts.append(part)
    df = pd.concat(parts, ignore_index=True)
    df["product_code"] = df["product"].map(PRODUCT_CODES)
    return df.sort_values(["week", "product"]).reset_index(drop=True)


def fit(train: pd.DataFrame) -> LGBMClassifier:
    model = LGBMClassifier(n_estimators=200, learning_rate=0.05, num_leaves=8, min_child_samples=10, verbose=-1)
    return model.fit(train[FEATURES], train["alert_next"])


def fit_baseline(train: pd.DataFrame) -> LogisticRegression:
    """Бейзлайн: логистическая регрессия только по текущему индексу."""
    return LogisticRegression().fit(train[BASELINE_FEATURES], train["alert_next"])


def predict_proba(model, df: pd.DataFrame, features: list[str]) -> np.ndarray:
    """Вероятность тревоги на следующей неделе."""
    return model.predict_proba(df[features])[:, 1]


def _first_alarm(test: pd.DataFrame, prob: np.ndarray, product: str, start: str, end: str):
    """Первая неделя в [start, end) с вероятностью >= 0.5 и сколько недель до end."""
    mask = (test["product"] == product).to_numpy() & test["week"].between(
        pd.Timestamp(start), pd.Timestamp(end), inclusive="left"
    ).to_numpy() & (prob >= 0.5)
    if not mask.any():
        return None, None
    week = test.loc[mask, "week"].min()
    return str(week.date()), float((pd.Timestamp(end) - week).days / 7)


def evaluate(weekly: pd.DataFrame, split: str = "2025-01-01") -> list[dict]:
    """Обучение на неделях до split, проверка на неделях после (все товары вместе)."""
    from src.evaluation.backtest import product_backtest

    backtests = {p: product_backtest(weekly, p, STARTS.get(p, START)) for p in PRODUCT_CODES}
    data = build_dataset(backtests, weekly)
    train, test = data[data["week"] < pd.Timestamp(split)], data[data["week"] >= pd.Timestamp(split)]

    model, baseline = fit(train), fit_baseline(train)
    prob_m = predict_proba(model, test, FEATURES)
    prob_b = predict_proba(baseline, test, BASELINE_FEATURES)
    y = test["alert_next"].to_numpy()
    size = f"{len(test)} нед., {int(y.sum())} тревожных"

    def auc(prob):
        return float(roc_auc_score(y, prob)) if len(set(y)) > 1 else None

    def recall(prob):
        return float(np.mean(prob[y == 1] >= 0.5)) if y.sum() else None

    def precision(prob):
        return float(np.mean(y[prob >= 0.5] == 1)) if (prob >= 0.5).any() else None

    rows = [
        {"metric": f"Раннее предупреждение: Brier ({size})", "model": metrics.brier(y, prob_m),
         "baseline": metrics.brier(y, prob_b), "target": "модель < бейзлайн"},
        {"metric": f"Раннее предупреждение: ROC-AUC ({size})", "model": auc(prob_m),
         "baseline": auc(prob_b), "target": "модель > бейзлайн"},
        {"metric": f"Раннее предупреждение: recall при p>=0.5 ({int(y.sum())} положит.)", "model": recall(prob_m),
         "baseline": recall(prob_b), "target": "выше бейзлайна"},
        {"metric": f"Раннее предупреждение: precision при p>=0.5 ({size})", "model": precision(prob_m),
         "baseline": precision(prob_b), "target": "выше бейзлайна"},
    ]
    week_m, lead_m = _first_alarm(test, prob_m, "propane", "2025-09-01", "2026-01-12")
    week_b, lead_b = _first_alarm(test, prob_b, "propane", "2025-09-01", "2026-01-12")
    rows.append({"metric": "propane: первая тревога до 2026-01-12 (неделя)", "model": week_m,
                 "baseline": week_b, "target": "раньше"})
    rows.append({"metric": "propane: опережение потолка, недель", "model": lead_m,
                 "baseline": lead_b, "target": "≥ 3"})

    # Правило, которое идёт в продукт: «индекс ≥ порога и растёт» (ML выше пока проигрывает ему)
    from src.config import EARLY_WARNING_INDEX

    rule = ((test["art_index"] >= EARLY_WARNING_INDEX) & (test["index_chg"] > 0)).astype(float).to_numpy()
    week_r, lead_r = _first_alarm(test, rule, "propane", "2025-09-01", "2026-01-12")
    name = f"правило «индекс ≥ {EARLY_WARNING_INDEX:.0%} и растёт»"
    rows += [
        {"metric": f"{name}: recall ({int(y.sum())} положит.)", "model": recall(rule), "target": "≥ 0.7"},
        {"metric": f"{name}: precision ({size})", "model": precision(rule), "target": "≥ 0.7"},
        {"metric": f"{name}: пропан, первая тревога / опережение потолка", "model": f"{week_r} / {lead_r} нед.",
         "target": "≥ 3 нед."},
    ]
    return rows


def latest_probability(weekly: pd.DataFrame, index_table: pd.DataFrame) -> pd.DataFrame:
    """Вероятность тревоги на следующей неделе для последней недели каждого товара.

    Индекс берём из index_table (недели, товар, art_index); учимся на всех строках, где известна следующая неделя.
    """
    backtests = {p: g[["week", "art_index"]] for p, g in index_table.groupby("product") if p in PRODUCT_CODES}
    model = fit(build_dataset(backtests, weekly))
    features = _features(backtests, weekly)
    latest = features.sort_values("week").groupby("product").tail(1).copy()
    latest["prob_alert_next"] = predict_proba(model, latest, FEATURES)
    return latest[["week", "product", "art_index", "prob_alert_next"]].reset_index(drop=True)
