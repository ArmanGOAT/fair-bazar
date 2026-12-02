"""Метрики качества. Каждая — одна короткая функция."""
import numpy as np
import pandas as pd


def coverage(y, low, high) -> float:
    """Доля недель, где цена внутри коридора. Цель ~ config.COVERAGE на чистых неделях."""
    y, low, high = np.asarray(y), np.asarray(low), np.asarray(high)
    return float(np.mean((y >= low) & (y <= high)))


def pinball_loss(y, prediction, quantile: float) -> float:
    """Ошибка квантильного прогноза (меньше = лучше)."""
    diff = np.asarray(y) - np.asarray(prediction)
    return float(np.mean(np.maximum(quantile * diff, (quantile - 1) * diff)))


def brier(y_true, prob) -> float:
    """Ошибка вероятностного прогноза события 0/1 (меньше = лучше)."""
    return float(np.mean((np.asarray(prob) - np.asarray(y_true)) ** 2))


def recall_at_fpr(labels, scores, fpr: float = 0.05) -> float:
    """Доля пойманных аномалий, если допускаем fpr ложных тревог среди нормальных случаев."""
    labels, scores = np.asarray(labels), np.asarray(scores)
    threshold = np.quantile(scores[labels == 0], 1 - fpr)
    return float(np.mean(scores[labels == 1] > threshold))


def alerts_per_year(alerts: pd.Series) -> float:
    """Число тревожных недель в год (на чистых неделях это ложные тревоги)."""
    return float(alerts.sum() / (len(alerts) / 52)) if len(alerts) else 0.0


def lead_time_weeks(weeks: pd.Series, alerts: pd.Series, event_date: str, lookback_weeks: int = 16) -> float | None:
    """За сколько недель до события (например, потолка цены) появилась первая тревога."""
    event = pd.Timestamp(event_date)
    window = (weeks < event) & (weeks >= event - pd.Timedelta(weeks=lookback_weeks))
    flagged = weeks[window & alerts]
    if flagged.empty:
        return None
    return float((event - flagged.min()).days / 7)


def excess_money(price, high, volume) -> float:
    """Сколько денег прошло через биржу сверх верхней границы коридора, сумов."""
    excess = np.clip(np.asarray(price) - np.asarray(high), 0, None)
    return float(np.sum(excess * np.asarray(volume)))
