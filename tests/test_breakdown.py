"""Тесты /breakdown: шаги складываются в цену, цена ниже нормы, 404."""
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from src.api import main

WEEK = pd.Timestamp("2026-11-23")


def make_tables(price):
    index_table = pd.DataFrame({"product": ["wheat"], "week": [WEEK], "price": [price], "mid": [2_700_000.0], "high": [3_000_000.0]})
    weekly = pd.DataFrame({
        "product": ["wheat"], "week": [WEEK], "world_price_usd": [200.0], "transport_usd": [20.0],
        "usd_uzs": [12_000.0], "parity": [2_800_000.0],
    })
    return {"index_table": index_table, "weekly": weekly}


@pytest.fixture
def client_for(monkeypatch):
    def make(price):
        tables = make_tables(price)
        monkeypatch.setattr(main, "load_table", lambda name: tables[name])
        return TestClient(main.app)
    return make


def test_steps_add_up(client_for):
    data = client_for(3_500_000.0).get("/breakdown/wheat").json()
    values = {s["key"]: s["value"] for s in data["steps"]}
    assert values["world"] + values["transport"] + values["taxes"] == pytest.approx(data["parity"])
    assert data["parity"] + values["market"] == pytest.approx(data["mid"])
    assert data["mid"] + values["band"] == pytest.approx(data["high"])
    assert data["high"] + values["unexplained"] == pytest.approx(data["price"])
    assert values["unexplained"] == 500_000.0
    assert data["price_below_norm"] is False


def test_price_below_norm(client_for):
    data = client_for(2_900_000.0).get("/breakdown/wheat?week=2026-11-23").json()
    assert data["unexplained"] == 0
    assert data["steps"][-1]["value"] == 0
    assert data["price_below_norm"] is True


def test_404_cases(client_for):
    client = client_for(3_500_000.0)
    assert client.get("/breakdown/unknown").status_code == 404
    assert client.get("/breakdown/wheat?week=2020-01-06").status_code == 404
    assert client.get("/breakdown/wheat?week=bad").status_code == 404


def test_nan_is_404(monkeypatch):
    tables = make_tables(float("nan"))
    monkeypatch.setattr(main, "load_table", lambda name: tables[name])
    assert TestClient(main.app).get("/breakdown/wheat").status_code == 404
