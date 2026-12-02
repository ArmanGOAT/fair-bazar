"""Модель D. Прогноз скачка: вероятность, что цена на следующей неделе выйдет за верх коридора.

Здесь прошлые цены использовать МОЖНО: это прогноз «какой цена будет», а не справедливая цена.
Обе модели отдают квантили на одних и тех же уровнях, дальше — общая функция prob_above.
"""
import numpy as np
import pandas as pd

LEVELS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]
_CHRONOS = None  # модель загружается один раз


def naive_quantiles(prices: pd.Series, horizon: int = 1, lookback: int = 156) -> np.ndarray:
    """Бейзлайн: последняя цена x исторические изменения за horizon недель (последние 3 года)."""
    log_prices = np.log(prices.to_numpy(dtype=float))
    changes = log_prices[horizon:] - log_prices[:-horizon]
    changes = changes[-lookback:]
    return prices.iloc[-1] * np.exp(np.quantile(changes, LEVELS))


def chronos_quantiles(prices: pd.Series, horizon: int = 1, model_name: str = "amazon/chronos-bolt-small") -> np.ndarray:
    """Chronos-Bolt без дообучения. Нужно: pip install chronos-forecasting torch."""
    global _CHRONOS
    import torch
    from chronos import BaseChronosPipeline

    if _CHRONOS is None:
        _CHRONOS = BaseChronosPipeline.from_pretrained(model_name, device_map="cpu")
    context = torch.tensor(prices.to_numpy(dtype=float), dtype=torch.float32)
    quantiles, _mean = _CHRONOS.predict_quantiles(context, prediction_length=horizon, quantile_levels=LEVELS)
    return quantiles[0, horizon - 1, :].numpy()


def prob_above(quantile_values: np.ndarray, threshold: float) -> float:
    """P(цена > threshold) по квантилям прогноза (линейная интерполяция функции распределения)."""
    cdf = np.interp(threshold, np.sort(quantile_values), LEVELS, left=0.0, right=1.0)
    return float(1 - cdf)
