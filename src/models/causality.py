"""Модель F. Тест Грейнджера: предсказывает ли изменение объёма предложения изменение цены пропана.

Гипотеза проекта: при манипуляции продавцы сначала урезают объём, потом растёт цена.
Если прошлые изменения объёма помогают предсказать изменение цены (p < 0,05) — это подтверждает
связь «объём -> цена» в среднем по истории. Это не доказательство вины кого-либо.

Данные: недельные сводки биржи (weekly_digests, объём выставленного) + недельная цена (weekly).
ОГРАНИЧЕНИЕ: сводки есть не за каждую неделю (дыры 2–6 недель), поэтому шаг ряда — «соседние
сводки», а не ровно неделя. Результат ориентировочный.

Запуск: python -m src.models.causality
"""
import numpy as np
import pandas as pd
from statsmodels.tsa.stattools import grangercausalitytests

from src.evaluation.report import save_metrics
from src.pipelines.storage import load_table

LAGS = [1, 2, 3, 4]


def volume_price_changes(digests: pd.DataFrame, weekly: pd.DataFrame, product: str = "propane") -> pd.DataFrame:
    """Лог-изменения объёма и цены между соседними сводками."""
    volume = digests[digests["product"] == product][["week", "offered_t"]]
    price = weekly[weekly["product"] == product][["week", "price"]]
    df = volume.merge(price, on="week").dropna().sort_values("week")
    df = df[(df["offered_t"] > 0) & (df["price"] > 0)]
    return pd.DataFrame({
        "week": df["week"],
        "price_chg": np.log(df["price"]).diff(),
        "volume_chg": np.log(df["offered_t"]).diff(),
    }).dropna().reset_index(drop=True)


def granger_pvalues(changes: pd.DataFrame, lags: list[int] = LAGS) -> dict[int, float]:
    """p-value F-теста «объём -> цена» для каждого лага. Первая колонка — следствие, вторая — причина."""
    results = grangercausalitytests(changes[["price_chg", "volume_chg"]], maxlag=max(lags))
    return {lag: float(results[lag][0]["ssr_ftest"][1]) for lag in lags}


def run(product: str = "propane") -> list[dict]:
    changes = volume_price_changes(load_table("weekly_digests"), load_table("weekly"), product)
    pvalues = granger_pvalues(changes)
    rows = [{"metric": f"{product}: Грейнджер «объём -> цена», лаг {lag} ({len(changes)} точек), p-value",
             "model": p, "target": "< 0.05 — связь есть"} for lag, p in pvalues.items()]
    save_metrics("F_causality", rows)
    return rows


if __name__ == "__main__":
    for row in run():
        print(f"{row['metric']}: {row['model']:.3f}")
