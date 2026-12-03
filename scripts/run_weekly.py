"""Еженедельный запуск: признаки -> справедливая цена -> аномалии -> прогноз -> тревоги -> LLM.

    python -m scripts.run_weekly             # без LLM
    python -m scripts.run_weekly --explain   # + LLM-карточки по тревогам (локальная Ollama, без внешних API)
"""
import sys

import numpy as np
import pandas as pd

from src.config import FAIR_PRICE_METHOD, PRODUCTS
from src.evaluation.backtest import walk_forward
from src.models import alerts, anomalies, fair_price, forecast, sellers
from src.pipelines import build_features, digests, external
from src.pipelines.storage import load_table, save_table, table_exists

MODEL_START = "2024-01-01"     # как EVAL_START в run_evaluate: тот же пошаговый бэктест, что на слайдах
RISK_WEEKS = 156               # риск по неделям — за последние ~3 года (окно графика), иначе медленно
ANOMALY_REASON_PCTL = 0.95     # с какого балла объяснять, что выбилось


def fair_price_table(weekly: pd.DataFrame) -> pd.DataFrame:
    """Коридор и индекс по всем неделям выбранным для товара методом (config.FAIR_PRICE_METHOD).
    Для истории это «в выборке»; честная проверка — в run_evaluate. Это публичная таблица: сайт и канал."""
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


def model_table(weekly: pd.DataFrame) -> pd.DataFrame:
    """«Чувствительный коридор» для кабинета регулятора: ML-модель в пошаговом бэктесте с MODEL_START.

    На каждой неделе модель знает только прошлое (так же, как в run_evaluate и на слайдах). Товары, где модель
    не обучается (мало чистых недель), пропускаются: в кабинете у них только осторожный коридор."""
    parts = []
    for product in PRODUCTS:
        try:
            part = walk_forward(weekly, product, MODEL_START)
        except ValueError as err:
            print(f"[model] {product}: {err} — в кабинете только осторожный коридор")
            continue
        part["method"] = "model"
        parts.append(part)
    return pd.concat(parts, ignore_index=True)


# Причины необычной недели: как описать отклонение признака (доля -> текст). RU и UZ (новый алфавит).
def _more_less(value: float, ru: str, uz: str) -> tuple[str, str]:
    word_ru, word_uz = ("больше", "köp") if value > 0 else ("меньше", "kam")
    return f"{ru} на {abs(value):.0%} {word_ru} нормы", f"{uz} me’yordan {abs(value):.0%} {word_uz}"


def _describe(feature: str, value: float) -> tuple[str, str]:
    if feature == "offered_vs_norm":
        return _more_less(value, "выставлено", "taklif")
    if feature == "buyers_vs_norm":
        return _more_less(value, "покупателей", "xaridorlar")
    if feature == "deals_vs_norm":
        return _more_less(value, "сделок", "bitimlar")
    if feature == "sold_share":
        if value >= 0.97:
            return "продано почти всё", "deyarli hammasi sotilgan"
        return f"продано {value:.0%} выставленного", f"taklifning {value:.0%} sotilgan"
    return f"цена за неделю {value:+.0%}", f"narx bir haftada {value:+.0%}"  # price_chg


def anomaly_reasons(df: pd.DataFrame, clean: pd.DataFrame, features: list[str]) -> tuple[pd.Series, pd.Series]:
    """Для недель с баллом ≥ ANOMALY_REASON_PCTL: 1–2 признака, сильнее всего отклонившихся от чистых недель
    (робастный z: отклонение от медианы в долях MAD). Остальным неделям — пустая строка."""
    ru = pd.Series("", index=df.index, dtype=object)
    uz = pd.Series("", index=df.index, dtype=object)
    median = clean[features].median()
    mad = (clean[features] - median).abs().median() * 1.4826 + 1e-9
    for idx in df.index[df["anomaly_pctl"] >= ANOMALY_REASON_PCTL]:
        z = ((df.loc[idx, features] - median) / mad).abs().dropna().sort_values(ascending=False)
        texts = [_describe(feature, float(df.loc[idx, feature])) for feature in z.index[:2]]
        ru[idx] = ", ".join(t[0] for t in texts)
        uz[idx] = ", ".join(t[1] for t in texts)
    return ru, uz


def anomaly_table(weekly: pd.DataFrame) -> pd.DataFrame:
    """anomaly_pctl: насколько неделя страннее обычных (0..1) по Isolation Forest.

    Нужны минимум 2 признака поведения с историей от 30 недель. Неделя без сводки биржи — NaN и
    has_digest = False: это «нет данных», а не «всё нормально» (правила тревог NaN пропускают).
    anomaly_reason / anomaly_reason_uz — что выбилось сильнее всего (только для недель с баллом ≥ 0,95).
    """
    market = anomalies.market_features(weekly)
    columns = ["week", "product", "anomaly_pctl", "has_digest", "anomaly_reason", "anomaly_reason_uz"]
    parts = []
    for product in PRODUCTS:
        df = market[market["product"] == product].copy()
        clean = df[fair_price.clean_weeks(df, product)]
        features = anomalies.usable_features(clean)
        df["anomaly_reason"] = ""
        df["anomaly_reason_uz"] = ""
        if len(features) < 2:
            print(f"[anomalies] {product}: мало истории поведения ({features}), детектор ждёт накопления сделок")
            df["anomaly_pctl"] = np.nan
            df["has_digest"] = False
        else:
            clean = clean.dropna(subset=features)
            model = anomalies.fit_isolation_forest(clean, features)
            clean_scores = np.sort(anomalies.anomaly_score(model, clean, features))
            scores = anomalies.anomaly_score(model, df, features)
            df["anomaly_pctl"] = np.searchsorted(clean_scores, scores) / len(clean_scores)
            df["has_digest"] = ~df[features].isna().any(axis=1)
            df.loc[~df["has_digest"], "anomaly_pctl"] = np.nan  # нет сводки за неделю — не судим
            df["anomaly_reason"], df["anomaly_reason_uz"] = anomaly_reasons(df, clean, features)
        parts.append(df[columns])
    return pd.concat(parts, ignore_index=True)


def add_anomalies(table: pd.DataFrame, anomaly: pd.DataFrame) -> pd.DataFrame:
    table = table.merge(anomaly, on=["week", "product"], how="left")
    table["has_digest"] = table["has_digest"].fillna(False).astype(bool)
    for column in ["anomaly_reason", "anomaly_reason_uz"]:
        table[column] = table[column].fillna("")
    return table


def risk_history(table: pd.DataFrame, weekly: pd.DataFrame, weeks: int = RISK_WEEKS) -> pd.Series:
    """Риск выйти за коридор на следующей неделе — для каждой из последних weeks недель.

    На неделе t прогноз видит только цены до t включительно (наивный: последняя цена x исторические изменения)
    и сравнивается с верхом коридора той же таблицы. Раньше окна — NaN."""
    risk = pd.Series(np.nan, index=table.index)
    for product in table["product"].unique():
        prices = weekly[weekly["product"] == product].sort_values("week").set_index("week")["price"].dropna()
        rows = table[table["product"] == product].sort_values("week").tail(weeks)
        for idx, row in rows.iterrows():
            history = prices[prices.index <= row["week"]]
            if len(history) < 10 or pd.isna(row["high"]):
                continue
            risk[idx] = forecast.prob_above(forecast.naive_quantiles(history), row["high"])
    return risk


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
    anomaly = anomaly_table(weekly)

    # Публичная таблица (сайт, канал): осторожный метод; prob_exit — только живой сигнал последней недели
    table = add_anomalies(fair_price_table(weekly), anomaly)
    table = add_forecast(table)
    table["risk"] = risk_history(table, weekly)  # история риска для графика в кабинете
    last = table.groupby("product")["week"].transform("max") == table["week"]
    table.loc[last, "risk"] = table.loc[last, "prob_exit"]  # последняя неделя = текущее значение в кабинете
    table = alerts.add_alerts(table)
    save_table(table, "index_table")

    # Таблица кабинета регулятора: чувствительный коридор (ML, пошагово); риск — к верху этого коридора
    model = add_anomalies(model_table(weekly), anomaly)
    model["prob_exit"] = risk_history(model, weekly, weeks=10_000)
    model["risk"] = model["prob_exit"]
    model = alerts.add_alerts(model)
    save_table(model, "index_table_model")
    print(f"[model] чувствительный коридор: {model['product'].nunique()} товаров, {len(model)} недель")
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
