"""Правило тревоги. Это код, а не модель: пороги видны и меняются в config.ALERT_THRESHOLDS."""
import pandas as pd

from src.config import ALERT_THRESHOLDS, EARLY_WARNING_INDEX


def alert_reasons(art_index: float, index_prev: float, anomaly_pctl: float, prob_exit: float, audience: str) -> list[str]:
    """Список причин тревоги. Пустой список = тревоги нет."""
    limits = ALERT_THRESHOLDS[audience]
    reasons = []
    if art_index >= limits["index"] and index_prev >= limits["index"]:
        reasons.append(f"индекс {art_index:.0%} вторую неделю подряд")
    if anomaly_pctl >= limits["anomaly_pctl"] and art_index > 0:
        reasons.append("необычное поведение рынка")
    if prob_exit >= limits["prob_exit"]:
        reasons.append(f"вероятность выхода за коридор {prob_exit:.0%}")
    if EARLY_WARNING_INDEX <= art_index < limits["index"] and art_index > index_prev:
        reasons.append(f"ранний сигнал: индекс {art_index:.0%} и растёт")
    return reasons


def add_alerts(table: pd.DataFrame) -> pd.DataFrame:
    """Добавляет колонки alert_regulator и alert_public (причины через «; »)."""
    table = table.sort_values(["product", "week"]).copy()
    table["index_prev"] = table.groupby("product")["art_index"].shift(1).fillna(0)
    for audience in ALERT_THRESHOLDS:
        texts = []
        for _, row in table.iterrows():
            reasons = alert_reasons(row["art_index"], row["index_prev"], row["anomaly_pctl"], row["prob_exit"], audience)
            texts.append("; ".join(reasons))
        table[f"alert_{audience}"] = texts
    return table
