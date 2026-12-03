"""Расследование по запросу (/investigate): агент подменён заглушкой — без Ollama и сети."""
import json
import time

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from src.api import main
from src.llm import explainer
from src.llm.client import OllamaUnavailable

WEEK = "2026-03-02"


@pytest.fixture
def client(monkeypatch, tmp_path):
    table = pd.DataFrame({"product": ["propane"], "week": [pd.Timestamp(WEEK)]})
    monkeypatch.setattr(main, "load_table", lambda name: table)
    monkeypatch.setattr(main, "CARDS_DIR", tmp_path)
    main._jobs.clear()
    return TestClient(main.app)


def _wait(client, url, want, timeout=5.0):
    end = time.time() + timeout
    while time.time() < end:
        body = client.get(url).json()
        if body["status"] == want:
            return body
        time.sleep(0.02)
    raise AssertionError(f"не дождались {want}: {body}")


def test_started_then_ready_then_cached(client, monkeypatch, tmp_path):
    calls = []

    def fake(product, week, spike_date, save=True):
        calls.append(spike_date)
        (tmp_path / f"{product}_{week}.json").write_text(json.dumps({"ok": 1}), encoding="utf-8")

    monkeypatch.setattr(explainer, "explain_alert", fake)
    url = f"/investigate/propane/{WEEK}"
    assert client.get(url).json()["status"] == "none"
    assert client.post(url).json() == {"status": "started"}
    assert _wait(client, url, "ready")["error"] is None
    assert client.post(url).json() == {"status": "ready"}
    assert calls == ["2026-03-08"]  # неделя + 6 дней, агент запущен один раз


def test_existing_card_is_ready_immediately(client, tmp_path):
    (tmp_path / f"propane_{WEEK}.json").write_text("{}", encoding="utf-8")
    assert client.post(f"/investigate/propane/{WEEK}").json() == {"status": "ready"}


def test_running_job_is_not_duplicated(client, monkeypatch):
    main._jobs[("propane", WEEK)] = {"status": "running", "error": None}
    monkeypatch.setattr(explainer, "explain_alert", lambda *a, **k: pytest.fail("второй запуск"))
    assert client.post(f"/investigate/propane/{WEEK}").json() == {"status": "running"}


@pytest.mark.parametrize("path", ["nope/2026-03-02", "propane/2026-03-09", "propane/bad-week"])
def test_bad_product_or_week_404(client, path):
    assert client.post(f"/investigate/{path}").status_code == 404
    assert client.get(f"/investigate/{path}").status_code == 404


def test_failure_is_reported(client, monkeypatch):
    def broken(*args, **kwargs):
        raise OllamaUnavailable("down")

    monkeypatch.setattr(explainer, "explain_alert", broken)
    url = f"/investigate/propane/{WEEK}"
    client.post(url)
    body = _wait(client, url, "failed")
    assert body["error"] == "Ollama не запущена"
