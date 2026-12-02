"""Еженедельный запуск: признаки -> справедливая цена -> аномалии -> прогноз -> тревоги -> LLM.

    python -m scripts.run_weekly             # без LLM
    python -m scripts.run_weekly --explain   # + LLM-карточки по тревогам (локальная Ollama, без внешних API)
"""
import sys

import numpy as np
import pandas as pd

from src.config import FAIR_PRICE_METHOD, PRODUCTS
from src.models import alerts, anomalies, fair_price, forecast, sellers
from src.pipelines import build_features, digests, external
from src.pipelines.storage import load_table, save_table, table_exists


def fair_price_table(weekly: pd.DataFrame) -> pd.DataFrame:
    """Коридор и индекс по всем неделям выбранным для товара методом (config.FAIR_PRICE_METHOD).
    Для истории это «в выборке»; честная проверка — в run_evaluate."""
    parts = []
    for product in PRODUCTS:
        df = weekly[weekly["product"] == product]
        train = df[fair_price.clean_weeks(df, product)]
        if FAIR_PRICE_METHOD[product] == "baseline":
            part = fair_price.baseline_predict(train, df)
        else:
            part = fair_price.predict(fair_price.fit(train), df)
        part["method"] = FAIR_PRICE_METHOD[product]
        parts.append(part)
    return pd.concat(parts, ignore_index=True)


def anomaly_table(weekly: pd.DataFrame) -> pd.DataFrame:
    """anomaly_pctl: насколько неделя страннее обычных (0..1) по Isolation Forest.

    Нужны минимум 2 признака поведения с историей от 30 недель. Пока сделки копятся — 0.
    """
    market = anomalies.market_features(weekly)
    parts = []
    for product in PRODUCTS:
        df = market[market["product"] == product].copy()
        clean = df[fair_price.clean_weeks(df, product)]
        features = anomalies.usable_features(clean)
        if len(features) < 2:
            print(f"[anomalies] {product}: мало истории поведения ({features}), детектор ждёт накопления сделок")
            df["anomaly_pctl"] = 0.0
        else:
            clean = clean.dropna(subset=features)
            model = anomalies.fit_isolation_forest(clean, features)
            clean_scores = np.sort(anomalies.anomaly_score(model, clean, features))
            scores = anomalies.anomaly_score(model, df, features)
            df["anomaly_pctl"] = np.searchsorted(clean_scores, scores) / len(clean_scores)
            df.loc[df[features].isna().any(axis=1), "anomaly_pctl"] = 0.0  # нет сводки за неделю — не судим
        parts.append(df[["week", "product", "anomaly_pctl"]])
    return pd.concat(parts, ignore_index=True)


def add_forecast(table: pd.DataFrame) -> pd.DataFrame:
    """Вероятность выхода за коридор на следующей неделе — только для последней недели (живой сигнал)."""
    table = table.copy()
    table["prob_exit"] = 0.0
    for product in PRODUCTS:
        rows = table[table["product"] == product].sort_values("week")
        try:
            quantiles = forecast.chronos_quantiles(rows["price"])
        except ImportError:
            quantiles = forecast.naive_quantiles(rows["price"])
        last_index = rows.index[-1]
        table.loc[last_index, "prob_exit"] = forecast.prob_above(quantiles, rows.loc[last_index, "high"])
    return table


def add_seller_tables() -> None:
    """Уровень продавцов — если уже накоплены lots (заявки с объёмами) и deals.

    Котировальный лист (таблица sheet) пока не даёт объёмов по продавцам [ПРОВЕРИТЬ колонку «Lot»],
    поэтому таблица lots появится, когда станет понятен её смысл или будет доступ к заявкам.
    """
    if not (table_exists("lots") and table_exists("deals")):
        print("[sellers] нет таблицы lots — проверки продавцов ждут данных об объёмах")
        return
    lots, deals = load_table("lots"), load_table("deals")
    features = anomalies.seller_features(lots, deals)
    shares = sellers.seller_shares(lots)
    flags = pd.concat([
        sellers.price_flags(features, shares),
        sellers.obligation_flags(lots, deals, sellers.load_obligated()),
    ], ignore_index=True)

    save_table(features, "seller_features")
    save_table(anomalies.effective_supply(lots, deals), "effective_supply")
    save_table(shares, "seller_shares")
    save_table(flags, "seller_flags")
    print(f"\n[sellers] флагов: {len(flags)}")
    if not flags.empty:
        print(flags[["product", "seller", "flag", "details"]].to_string(index=False))


def main() -> None:
    if "--no-download" not in sys.argv:
        external.update_all()  # курсы ЦБ, мировые цены, погода (докачиваются только новые недели)
        digests.run()          # недельные сводки биржи (скачиваются только новые)
    weekly = build_features.run()
    weekly = weekly.dropna(subset=["parity"])  # без мировой цены и курса справедливую цену не посчитать
    table = fair_price_table(weekly)
    table = table.merge(anomaly_table(weekly), on=["week", "product"], how="left")
    table["anomaly_pctl"] = table["anomaly_pctl"].fillna(0)
    table = add_forecast(table)
    table = alerts.add_alerts(table)
    save_table(table, "index_table")
    add_seller_tables()

    latest = table[table["week"] == table["week"].max()]
    print(latest[["product", "price", "high", "art_index", "prob_exit", "alert_regulator"]].to_string(index=False))

    if "--explain" in sys.argv:
        from src.llm.explainer import explain_alert

        for _, row in latest[latest["alert_regulator"] != ""].iterrows():
            week = row["week"].strftime("%Y-%m-%d")
            spike = (row["week"] + pd.Timedelta(days=6)).strftime("%Y-%m-%d")
            card = explain_alert(row["product"], week, spike)
            print(f"[llm] {row['product']} {week}: {card['verdict']}")


if __name__ == "__main__":
    main()
