"""Модель B. Справедливая цена и индекс искусственной цены.

Справедливая цена = импортный паритет x поправка, которую учит LightGBM.
ГЛАВНОЕ ПРАВИЛО: только внешние признаки. Прошлые цены биржи в признаки НЕ попадают,
иначе коридор «догоняет» манипуляцию и индекс падает к нулю в разгар дела.
"""
import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor

from src.config import CALIBRATION_WEEKS, COVERAGE, PRODUCTS, TRAIN_START, TRAIN_YEARS

FEATURES = [
    "parity_chg_4w", "usd_uzs_chg_4w", "rub_uzs_chg_4w", "kzt_uzs_chg_4w",
    "week_sin", "week_cos", "export_ban",
]
# Погода (temp_mean, hdd) проверена 02.12.2026: ухудшила пропан (ложных тревог 3,5 -> 4,7 в год),
# сезон уже учтён week_sin/week_cos. Погода остаётся в таблице weekly для прогноза.
QUANTILES = {"low": (1 - COVERAGE) / 2, "mid": 0.5, "high": 1 - (1 - COVERAGE) / 2}


def clean_weeks(df: pd.DataFrame, product: str) -> pd.Series:
    """True для недель, на которых можно учиться: после TRAIN_START и вне манипуляций/потолков."""
    mask = df["week"] >= pd.Timestamp(TRAIN_START)
    for start, end in PRODUCTS[product]["excluded"]:
        mask = mask & ~df["week"].between(pd.Timestamp(start), pd.Timestamp(end))
    return mask


def target(df: pd.DataFrame) -> pd.Series:
    """Учим не цену, а лог-отношение цена/паритет: оно стабильнее, и деревьям не надо экстраполировать."""
    return np.log(df["price"] / df["parity"])


def fit(train: pd.DataFrame) -> dict:
    """3 квантильные модели + конформная калибровка ширины коридора (CQR)."""
    train = train.dropna(subset=FEATURES + ["price", "parity"]).sort_values("week")
    min_rows = CALIBRATION_WEEKS + 52
    recent = train[train["week"] >= train["week"].max() - pd.DateOffset(years=TRAIN_YEARS)]
    # Редкие ряды (АИ-92 торгуется не каждую неделю): если за N лет мало точек — берём последние min_rows
    train = recent if len(recent) >= min_rows else train.tail(min_rows)
    if len(train) < min_rows:
        raise ValueError(f"Мало чистых недель для обучения: {len(train)}")
    fit_part = train.iloc[:-CALIBRATION_WEEKS]
    calib_part = train.iloc[-CALIBRATION_WEEKS:]

    models = {}
    for name, quantile in QUANTILES.items():
        model = LGBMRegressor(
            objective="quantile", alpha=quantile, n_estimators=200,
            learning_rate=0.05, num_leaves=8, min_child_samples=10, verbose=-1,
        )
        model.fit(fit_part[FEATURES], target(fit_part))
        models[name] = model

    # Насколько расширить коридор, чтобы на последних чистых неделях он покрывал COVERAGE
    y = target(calib_part).to_numpy()
    low = models["low"].predict(calib_part[FEATURES])
    high = models["high"].predict(calib_part[FEATURES])
    scores = np.maximum(low - y, y - high)
    level = min(1.0, COVERAGE * (len(scores) + 1) / len(scores))
    margin = float(np.quantile(scores, level))
    return {"models": models, "margin": margin}


def artificial_index(price: pd.Series, high: pd.Series) -> pd.Series:
    """Доля цены выше верхней границы коридора: max(0, цена - верх) / цена."""
    return ((price - high) / price).clip(lower=0)


def predict(fair_model: dict, df: pd.DataFrame) -> pd.DataFrame:
    """Коридор (low, mid, high) в сумах и индекс для каждой недели."""
    out = df[["week", "product", "price", "parity"]].copy()
    features = df[FEATURES]
    margin = fair_model["margin"]
    models = fair_model["models"]
    out["low"] = df["parity"] * np.exp(models["low"].predict(features) - margin)
    out["mid"] = df["parity"] * np.exp(models["mid"].predict(features))
    out["high"] = df["parity"] * np.exp(models["high"].predict(features) + margin)
    out["art_index"] = artificial_index(out["price"], out["high"])
    return out


def baseline_predict(train: pd.DataFrame, df: pd.DataFrame) -> pd.DataFrame:
    """Бейзлайн: паритет x исторические квантили отношения цена/паритет. ML должен быть лучше."""
    ratio = target(train.dropna(subset=["price", "parity"]))
    out = df[["week", "product", "price", "parity"]].copy()
    for name, quantile in QUANTILES.items():
        out[name] = df["parity"] * np.exp(ratio.quantile(quantile))
    out["art_index"] = artificial_index(out["price"], out["high"])
    return out


def explain(fair_model: dict, df: pd.DataFrame) -> pd.DataFrame:
    """Вклад каждого признака в справедливую цену (SHAP из LightGBM, в лог-шкале) — для «водопада»."""
    contributions = fair_model["models"]["mid"].predict(df[FEATURES], pred_contrib=True)
    return pd.DataFrame(contributions, columns=FEATURES + ["base"], index=df.index)
