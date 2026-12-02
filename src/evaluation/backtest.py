"""Пошаговый бэктест (walk-forward): на каждой неделе модель знает только прошлое."""
import pandas as pd

from src.models import fair_price


def walk_forward(weekly: pd.DataFrame, product: str, start: str, step: int = 4, baseline: bool = False) -> pd.DataFrame:
    """Коридор и индекс для каждой недели с даты start. Модель переобучается раз в step недель."""
    df = weekly[weekly["product"] == product].sort_values("week").reset_index(drop=True)
    test_weeks = df.loc[df["week"] >= pd.Timestamp(start), "week"].tolist()

    results = []
    model = None
    train = None
    for number, week in enumerate(test_weeks):
        if number % step == 0:
            history = df[df["week"] < week]
            train = history[fair_price.clean_weeks(history, product)]
            if not baseline:
                model = fair_price.fit(train)
        current = df[df["week"] == week]
        if baseline:
            results.append(fair_price.baseline_predict(train, current))
        else:
            results.append(fair_price.predict(model, current))
    return pd.concat(results, ignore_index=True)


def product_backtest(weekly: pd.DataFrame, product: str, start: str, step: int = 4) -> pd.DataFrame:
    """Бэктест тем методом, который выбран для товара в config.FAIR_PRICE_METHOD."""
    from src.config import FAIR_PRICE_METHOD

    return walk_forward(weekly, product, start, step, baseline=FAIR_PRICE_METHOD[product] == "baseline")
