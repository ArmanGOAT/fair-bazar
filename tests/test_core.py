"""Быстрые тесты чистых функций (без интернета и без API). Запуск: pytest"""
import numpy as np
import pandas as pd

from src.evaluation import metrics
from src.llm.checks import decide_verdict, verify_causes
from src.models import anomalies, fair_price, forecast
from src.pipelines.lot_names import detect_product, extract_seller, normalize


# ---------- разбор лотов ----------
def test_extract_seller():
    assert extract_seller("Сжиженный газ АО «Узбекнефтегаз» склад 1") == "Узбекнефтегаз"


def test_normalize_cyrillic_and_latin_match():
    assert normalize("Навоиазот") == normalize("Navoiazot")
    assert normalize("Ўзбекнефтгаз") == normalize("O‘zbekneftgaz")


def test_detect_product():
    assert detect_product("Автобензин АИ-92") == "ai92"
    assert detect_product("Propan MChJ") == "propane"
    assert detect_product("Bug'doy uni 1-nav") == "flour"


def test_detect_wheat_and_sugar():
    assert detect_product("Пшеница 3 класс") == "wheat"
    assert detect_product("Мука пшеничная 1 сорт") == "flour"  # мука, а не пшеница
    assert detect_product("Сахар-песок категории ТС-2") == "sugar"
    assert detect_product("Этиловый спирт из сока сахарного тростника") is None


# ---------- справедливая цена ----------
def test_no_exchange_price_in_features():
    assert "price" not in fair_price.FEATURES
    assert not any("price_chg" in name for name in fair_price.FEATURES)


def test_artificial_index():
    index = fair_price.artificial_index(pd.Series([10.0, 8.0]), pd.Series([8.2, 8.2]))
    assert np.allclose(index, [0.18, 0.0])


# ---------- аномалии ----------
def test_effective_supply():
    lots = pd.DataFrame({"date": ["d1", "d1"], "product": ["p", "p"], "volume_t": [10.0, 30.0], "start_price": [100.0, 150.0]})
    deals = pd.DataFrame({"date": ["d1"], "product": ["p"], "price": [120.0]})
    result = anomalies.effective_supply(lots, deals)
    assert result.loc[0, "effective_t"] == 10.0
    assert np.isclose(result.loc[0, "hidden_share"], 0.75)


# ---------- прогноз ----------
def test_prob_above():
    quantiles = np.array([90, 92, 94, 96, 100, 104, 106, 108, 110], dtype=float)
    assert forecast.prob_above(quantiles, 100) == 0.5
    assert forecast.prob_above(quantiles, 200) == 0.0


# ---------- проверки LLM ----------
def test_verify_causes_drops_unseen_and_late():
    causes = [
        {"url": "a", "date": "2026-07-01", "explains_rise": True},
        {"url": "invented", "date": "2026-07-01", "explains_rise": True},
        {"url": "b", "date": "2026-08-01", "explains_rise": True},
    ]
    kept = verify_causes(causes, seen_urls={"a", "b"}, spike_date="2026-07-08")
    assert [c["url"] for c in kept] == ["a"]
    assert decide_verdict(kept) == "объяснено"
    assert decide_verdict([]) == "не объяснено"


# ---------- метрики ----------
def test_metrics():
    assert metrics.coverage([1, 5, 10], [0, 0, 0], [6, 6, 6]) == 2 / 3
    assert metrics.recall_at_fpr([0] * 20 + [1, 1], list(range(20)) + [100, 0], fpr=0.05) == 0.5
    weeks = pd.Series(pd.date_range("2025-11-03", periods=10, freq="W-MON"))
    alerts = pd.Series([False] * 3 + [True] * 7)
    assert metrics.lead_time_weeks(weeks, alerts, "2026-01-12") == 7.0
