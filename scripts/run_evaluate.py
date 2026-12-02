"""Проверка всех моделей против бейзлайнов -> reports/metrics/*.json и reports/SUMMARY.md.

    python -m scripts.run_evaluate
"""
import numpy as np
import pandas as pd

from src.config import PRODUCTS
from src.evaluation import metrics
from src.evaluation.backtest import walk_forward
from src.evaluation.report import save_metrics
from src.evaluation.synthetic import inject
from src.models import anomalies, early_warning, fair_price, forecast
from src.pipelines.lot_names import parse_lot_name
from src.pipelines.storage import load_table
from src.config import GOLDEN_DIR

EVAL_START = "2024-01-01"
REGULATOR_ACTIONS = {"propane": "2026-01-12"}  # потолок цены на пропан [ФАКТ]
ALERT_INDEX = 0.05


def evaluate_fair_price(weekly: pd.DataFrame) -> dict:
    rows, backtests = [], {}
    for product in PRODUCTS:
        model_bt = walk_forward(weekly, product, EVAL_START)
        base_bt = walk_forward(weekly, product, EVAL_START, baseline=True)
        backtests[product] = model_bt
        clean_m = model_bt[fair_price.clean_weeks(model_bt, product)]
        clean_b = base_bt[fair_price.clean_weeks(base_bt, product)]
        rows.append({"metric": f"{product}: покрытие коридора (чистые недели)",
                     "model": metrics.coverage(clean_m["price"], clean_m["low"], clean_m["high"]),
                     "baseline": metrics.coverage(clean_b["price"], clean_b["low"], clean_b["high"]),
                     "target": "0.85–0.95"})
        rows.append({"metric": f"{product}: тревог в год на чистых неделях",
                     "model": metrics.alerts_per_year(clean_m["art_index"] >= ALERT_INDEX),
                     "baseline": metrics.alerts_per_year(clean_b["art_index"] >= ALERT_INDEX),
                     "target": "≤ 1"})
        model_alarms = metrics.alerts_per_year(clean_m["art_index"] >= ALERT_INDEX)
        base_alarms = metrics.alerts_per_year(clean_b["art_index"] >= ALERT_INDEX)
        model_cov = metrics.coverage(clean_m["price"], clean_m["low"], clean_m["high"])
        model_ok = model_alarms <= base_alarms and 0.85 <= model_cov <= 0.99
        rows.append({"metric": f"{product}: рекомендуемый метод", "model": "model" if model_ok else "baseline",
                     "target": "сверить с config.FAIR_PRICE_METHOD"})
        if product in REGULATOR_ACTIONS:
            event = REGULATOR_ACTIONS[product]
            rows.append({"metric": f"{product}: опережение регулятора, недель",
                         "model": metrics.lead_time_weeks(model_bt["week"], model_bt["art_index"] >= ALERT_INDEX, event),
                         "baseline": metrics.lead_time_weeks(base_bt["week"], base_bt["art_index"] >= ALERT_INDEX, event),
                         "target": "≥ 3"})
    save_metrics("B_fair_price", rows)
    return backtests


def evaluate_anomalies(weekly: pd.DataFrame) -> None:
    market = anomalies.market_features(weekly)
    rows = []
    # Сигнатура пропана-2025: объём вниз, всё раскуплено, покупателей больше, цена вверх
    shifts = {"offered_vs_norm": -0.4, "sold_share": 0.05, "buyers_vs_norm": 0.3, "deals_vs_norm": -0.4, "price_chg": 0.1}
    for product in PRODUCTS:
        df = market[market["product"] == product]
        clean = df[fair_price.clean_weeks(df, product)]
        features = anomalies.usable_features(clean)
        if len(features) < 2:
            rows.append({"metric": f"{product}: аномалии", "model": None, "baseline": None,
                         "target": "ждём ≥30 недель сделок (сейчас есть только изменение цены)"})
            continue
        clean = clean.dropna(subset=features)
        model = anomalies.fit_isolation_forest(clean, features)
        # Недель со сводками мало (~40), поэтому усредняем по 20 случайным вставкам
        for strength in (1, 2):
            recall_model, recall_base = [], []
            for seed in range(20):
                test = inject(clean, {f: shifts[f] * strength for f in features}, share=0.2, seed=seed)
                recall_model.append(metrics.recall_at_fpr(test["label"], anomalies.anomaly_score(model, test, features), fpr=0.1))
                recall_base.append(metrics.recall_at_fpr(test["label"], anomalies.zscore_score(test, features), fpr=0.1))
            rows.append({"metric": f"{product}: пойманных вставок x{strength} при 10% ложных ({len(clean)} нед.)",
                         "model": float(np.mean(recall_model)), "baseline": float(np.mean(recall_base)),
                         "target": "выше бейзлайна"})
    save_metrics("C_anomalies", rows)


def evaluate_forecast(weekly: pd.DataFrame, backtests: dict) -> None:
    """Событие: цена через неделю выше текущей верхней границы коридора."""
    try:
        import chronos  # noqa: F401
        use_chronos = True
    except ImportError:
        use_chronos = False

    rows = []
    for product, bt in backtests.items():
        prices = weekly[weekly["product"] == product].set_index("week")["price"].sort_index()
        bt = bt.sort_values("week").reset_index(drop=True)
        naive_p, chronos_p, labels = [], [], []
        for i in range(len(bt) - 1):
            history = prices[prices.index <= bt.loc[i, "week"]]
            threshold = bt.loc[i, "high"]
            labels.append(int(bt.loc[i + 1, "price"] > threshold))
            naive_p.append(forecast.prob_above(forecast.naive_quantiles(history), threshold))
            if use_chronos:
                chronos_p.append(forecast.prob_above(forecast.chronos_quantiles(history), threshold))
        rows.append({"metric": f"{product}: Brier (меньше = лучше)",
                     "model": metrics.brier(labels, chronos_p) if chronos_p else None,
                     "baseline": metrics.brier(labels, naive_p),
                     "target": "модель < бейзлайн (model пусто = Chronos не установлен)"})
    save_metrics("D_forecast", rows)


def evaluate_lot_parser() -> None:
    """Точность правил на ручной разметке data/golden/lots_labeled.csv (без LLM, бесплатно)."""
    golden = pd.read_csv(GOLDEN_DIR / "lots_labeled.csv")
    parsed = [parse_lot_name(name, use_llm=False) for name in golden["lot_name"]]
    seller_ok = np.mean([p["seller"] == s for p, s in zip(parsed, golden["seller"])])
    product_ok = np.mean([p["product"] == s for p, s in zip(parsed, golden["product"])])
    save_metrics("A_lot_parser", [
        {"metric": "продавец: точность правил", "model": float(seller_ok), "target": "≥ 0.95 (с LLM)"},
        {"metric": "товар: точность правил", "model": float(product_ok), "target": "≥ 0.95 (с LLM)"},
    ])


def save_timeline(weekly: pd.DataFrame) -> None:
    """Честная история индекса (бэктест выбранным методом) — для «машины времени» на сайте."""
    from src.evaluation.backtest import product_backtest
    from src.pipelines.storage import save_table

    parts = [product_backtest(weekly, product, "2024-01-01") for product in PRODUCTS]
    save_table(pd.concat(parts, ignore_index=True), "backtest")


def main() -> None:
    weekly = load_table("weekly").dropna(subset=["parity"])
    save_timeline(weekly)
    evaluate_lot_parser()
    backtests = evaluate_fair_price(weekly)
    evaluate_anomalies(weekly)
    evaluate_forecast(weekly, backtests)
    save_metrics("E_early_warning", early_warning.evaluate(weekly))
    print(open("reports/SUMMARY.md", encoding="utf-8").read())


if __name__ == "__main__":
    main()
