"""Тесты раннего предупреждения на синтетических данных (без сети и без реальных таблиц)."""
import numpy as np
import pandas as pd

from src.models import early_warning as ew

WEEKS = pd.date_range("2024-01-01", periods=60, freq="W-MON")


def _synthetic():
    """Два товара, 60 недель. Индекс propane = 0.01*номер недели (бывает >= 0.05), ai92 = 0."""
    backtests, rows = {}, []
    for product, slope in [("propane", 0.01), ("ai92", 0.0)]:
        bt = pd.DataFrame({"week": WEEKS, "art_index": slope * np.arange(60)})
        backtests[product] = bt
        rows.append(pd.DataFrame({
            "week": WEEKS, "product": product, "price": 100 + np.arange(60.0), "parity": 90.0,
            "week_sin": 0.0, "week_cos": 1.0, "parity_chg_4w": 0.0, "temp_mean": 10.0, "hdd": 5.0,
            "offered_t": 10.0, "sold_t": 5.0, "buyers": 3.0,
        }))
    return backtests, pd.concat(rows, ignore_index=True)


def test_label_is_next_week_and_last_row_dropped():
    backtests, weekly = _synthetic()
    data = ew.build_dataset(backtests, weekly)
    prop = data[data["product"] == "propane"].sort_values("week").reset_index(drop=True)
    assert len(prop) == 59                      # последняя неделя без следующей — убрана
    assert prop["week"].max() == WEEKS[-2]
    # индекс недели n = 0.01*n; метка недели n = (0.01*(n+1) >= 0.05), т.е. n >= 4
    expected = (np.arange(59) + 1 >= 5).astype(int)
    assert prop["alert_next"].tolist() == expected.tolist()
    assert data[data["product"] == "ai92"]["alert_next"].sum() == 0


def test_gap_longer_than_14_days_drops_row():
    backtests, weekly = _synthetic()
    bt = backtests["propane"]
    backtests["propane"] = bt[bt["week"] != WEEKS[30]].reset_index(drop=True)  # дыра в 2 недели = 14 дней
    data = ew.build_dataset(backtests, weekly)
    assert WEEKS[29] in set(data[data["product"] == "propane"]["week"])         # ровно 14 дней — можно
    backtests["propane"] = bt[~bt["week"].isin([WEEKS[30], WEEKS[31]])].reset_index(drop=True)  # 21 день
    data = ew.build_dataset(backtests, weekly)
    assert WEEKS[29] not in set(data[data["product"] == "propane"]["week"])


def test_features_do_not_use_next_week():
    backtests, weekly = _synthetic()
    base = ew.build_dataset(backtests, weekly)
    # Меняем только будущее (индекс и цену после недели 40): признаки недель <= 39 не должны измениться
    backtests2 = {p: bt.copy() for p, bt in backtests.items()}
    weekly2 = weekly.copy()
    for bt in backtests2.values():
        bt.loc[bt["week"] > WEEKS[40], "art_index"] = 9.0
    weekly2.loc[weekly2["week"] > WEEKS[40], ["price", "offered_t", "sold_t", "buyers", "temp_mean"]] = 999.0
    changed = ew.build_dataset(backtests2, weekly2)
    old = base[base["week"] <= WEEKS[39]].reset_index(drop=True)
    new = changed[changed["week"] <= WEEKS[39]].reset_index(drop=True)
    pd.testing.assert_frame_equal(old[ew.FEATURES], new[ew.FEATURES])
    assert "alert_next" not in ew.FEATURES


def test_fit_and_predict_shapes():
    backtests, weekly = _synthetic()
    data = ew.build_dataset(backtests, weekly)
    prob = ew.predict_proba(ew.fit(data), data, ew.FEATURES)
    prob_base = ew.predict_proba(ew.fit_baseline(data), data, ew.BASELINE_FEATURES)
    assert len(prob) == len(prob_base) == len(data)
    assert ((prob >= 0) & (prob <= 1)).all()
