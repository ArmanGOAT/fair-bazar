"""Кабинет регулятора: NaN в тревогах, аномалии «нет данных» с причинами, риск по неделям, API method/audience."""
import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from scripts import run_weekly
from src.api import main
from src.models import alerts


def test_alert_reasons_skip_nan():
    """Нет сводки (anomaly_pctl = NaN) или прогноза (prob_exit = NaN) — нет причины тревоги, и ничего не падает."""
    assert alerts.alert_reasons(0.0, 0.0, np.nan, np.nan, "regulator") == []
    assert alerts.alert_reasons(np.nan, np.nan, np.nan, 0.0, "public") == []
    # Остальные правила работают как раньше
    reasons = alerts.alert_reasons(0.12, 0.11, np.nan, 0.8, "public")
    assert reasons == ["индекс 12% вторую неделю подряд", "вероятность выхода за коридор 80%"]


def test_add_alerts_with_nan_anomaly():
    table = pd.DataFrame({
        "product": ["wheat"] * 3, "week": pd.date_range("2026-01-05", periods=3, freq="W-MON"),
        "art_index": [0.0, 0.06, 0.07], "anomaly_pctl": [np.nan, 0.99, np.nan], "prob_exit": [0.0, 0.0, np.nan],
    })
    out = alerts.add_alerts(table)
    assert out["alert_regulator"].tolist()[2] == "индекс 7% вторую неделю подряд"
    assert "необычное поведение рынка" in out["alert_regulator"].tolist()[1]


def _weekly(n=80, gap_every=5):
    """Сводки по пропану: каждая gap_every-я неделя без сводки; последняя неделя — резкий рост выставленного."""
    weeks = pd.date_range("2021-01-04", periods=n, freq="W-MON")
    rng = np.random.default_rng(0)
    offered = 5000 + rng.normal(0, 200, n)
    offered[-1] = 30000
    df = pd.DataFrame({
        "week": weeks, "product": "propane", "price": 5e6 + rng.normal(0, 5e4, n),
        "offered_t": offered, "sold_t": offered * 0.9, "buyers": 200 + rng.normal(0, 10, n), "deals": np.nan,
    })
    no_digest = (np.arange(n) % gap_every == 0) & (np.arange(n) < n - 1)
    df.loc[no_digest, ["offered_t", "sold_t", "buyers"]] = np.nan
    return df


def test_anomaly_table_marks_missing_digest_and_explains():
    out = run_weekly.anomaly_table(_weekly())
    propane = out[out["product"] == "propane"].sort_values("week")
    assert list(out.columns) == ["week", "product", "anomaly_pctl", "has_digest", "anomaly_reason", "anomaly_reason_uz"]
    missing = propane[~propane["has_digest"]]
    assert len(missing) > 0 and missing["anomaly_pctl"].isna().all()  # «нет данных», а не 0
    last = propane.iloc[-1]
    assert last["has_digest"] and last["anomaly_pctl"] >= 0.95
    assert "выставлено" in last["anomaly_reason"] and "больше нормы" in last["anomaly_reason"]
    assert "taklif" in last["anomaly_reason_uz"]
    # Обычные недели без объяснения
    assert (propane[propane["anomaly_pctl"] < 0.95]["anomaly_reason"] == "").all()


def test_risk_history_window_and_range():
    weekly = _weekly(n=60)
    table = weekly[["week", "product", "price"]].copy()
    table["high"] = table["price"] * 1.02
    risk = run_weekly.risk_history(table, weekly, weeks=20)
    assert risk.iloc[:40].isna().all()  # раньше окна — не считаем
    assert risk.iloc[40:].between(0, 1).all()


@pytest.fixture
def client(monkeypatch):
    week = pd.Timestamp("2026-11-23")
    public = pd.DataFrame({"product": ["propane", "crude"], "week": [week, week], "price": [1.0, 1.0],
                           "alert_regulator": ["", "индекс 6% вторую неделю подряд"], "alert_public": ["", ""]})
    model = pd.DataFrame({"product": ["propane"], "week": [week], "price": [1.0], "method": ["model"],
                          "alert_regulator": ["ранний сигнал: индекс 4% и растёт"], "alert_public": [""]})
    tables = {"index_table": public, "index_table_model": model}
    monkeypatch.setattr(main, "load_table", lambda name: tables[name])
    monkeypatch.setattr(main, "table_exists", lambda name: name in tables)
    return TestClient(main.app)


def test_index_method(client):
    assert client.get("/index/propane").json()[0].get("method") is None  # по умолчанию — публичная таблица
    assert client.get("/index/propane?method=model").json()[0]["method"] == "model"
    assert client.get("/index/crude?method=model").json() == []  # у товара нет ML-модели
    assert client.get("/index/propane?method=xxx").status_code == 422


def test_alerts_regulator_uses_model(client):
    regulator = {row["product"]: row["alert_regulator"] for row in client.get("/alerts?audience=regulator").json()}
    assert regulator == {"propane": "ранний сигнал: индекс 4% и растёт", "crude": "индекс 6% вторую неделю подряд"}
    assert client.get("/alerts?audience=public").json() == []


def test_sellers_since_while_window_short(monkeypatch):
    """Лотов меньше, чем за 28 дней — /sellers отдаёт дату первого лота (заголовок «Продавцы с …»)."""
    lots = pd.DataFrame({"date": pd.to_datetime(["2026-12-02", "2026-12-04"]), "product": ["propane"] * 2})
    shares = pd.DataFrame({"product": ["propane"], "seller": ["A"], "offered_t": [10.0], "share": [1.0]})
    tables = {"lots": lots, "seller_shares": shares}
    monkeypatch.setattr(main, "load_table", lambda name: tables[name])
    monkeypatch.setattr(main, "table_exists", lambda name: name in tables)
    client = TestClient(main.app)
    assert client.get("/sellers/propane").json()["since"] == "2026-12-02"
    tables["lots"] = pd.DataFrame({"date": pd.to_datetime(["2026-10-01", "2026-12-04"]), "product": ["propane"] * 2})
    assert client.get("/sellers/propane").json()["since"] is None
