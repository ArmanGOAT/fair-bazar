"""Синтетические манипуляции: размеченных дел мало, поэтому проверяем детектор на вставках."""
import numpy as np
import pandas as pd


def inject(df: pd.DataFrame, changes: dict[str, float], share: float = 0.05, seed: int = 42) -> pd.DataFrame:
    """Сдвигает признаки у случайной доли строк. label = 1 у изменённых строк.

    Пример: inject(market, {"offered_vs_8w": -0.4, "price_chg": 0.1}) — объём -40%, цена +10%.
    """
    df = df.reset_index(drop=True).copy()
    rng = np.random.default_rng(seed)
    rows = rng.choice(df.index.to_numpy(), size=max(1, int(len(df) * share)), replace=False)
    df["label"] = 0
    for column, delta in changes.items():
        df.loc[rows, column] = df.loc[rows, column] + delta
    df.loc[rows, "label"] = 1
    return df
