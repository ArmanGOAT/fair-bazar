"""Тесты LLM-части без Ollama: HTTP и модель подменяются заглушками."""
import json

import pandas as pd
import pytest
import requests

from src.llm import assistant, client, explainer, news_search


class FakeResponse:
    def __init__(self, payload: dict, status: int = 200):
        self.payload, self.status_code, self.text, self.ok = payload, status, json.dumps(payload), status == 200

    def json(self):
        return self.payload

    def raise_for_status(self):
        if self.status_code >= 400:
            raise requests.HTTPError(self.text)


def _offline(*args, **kwargs):
    raise requests.ConnectionError("нет соединения")


# ---------- клиент ----------
def test_chat_sends_schema_and_zero_temperature(monkeypatch):
    sent = {}

    def fake_post(url, json, timeout):
        sent.update(url=url, body=json, timeout=timeout)
        return FakeResponse({"message": {"content": '{"seller": "X", "product": "propane", "grade": "", "warehouse": ""}'}})

    monkeypatch.setattr(client.requests, "post", fake_post)
    from src.llm.lot_parser import LotInfo

    info = client.chat_json([{"role": "user", "content": "лот"}], LotInfo, system="правила")
    assert info.product == "propane"
    assert sent["url"].endswith("/api/chat")
    assert sent["body"]["stream"] is False
    assert sent["body"]["options"]["temperature"] == 0
    assert sent["body"]["format"]["properties"]["product"]["enum"][0] == "propane"
    assert sent["body"]["messages"][0] == {"role": "system", "content": "правила"}
    assert sent["timeout"] == 120


def test_chat_json_retries_once_on_bad_json(monkeypatch):
    answers = iter(["не json", '{"seller": "", "product": "other", "grade": "", "warehouse": ""}'])
    monkeypatch.setattr(client.requests, "post",
                        lambda url, json, timeout: FakeResponse({"message": {"content": next(answers)}}))
    from src.llm.lot_parser import LotInfo

    assert client.chat_json([{"role": "user", "content": "лот"}], LotInfo).product == "other"


def test_embed_posts_to_embed_endpoint(monkeypatch):
    def fake_post(url, json, timeout):
        assert url.endswith("/api/embed") and json["model"] == "bge-m3"
        return FakeResponse({"embeddings": [[1.0, 0.0] for _ in json["input"]]})

    monkeypatch.setattr(client.requests, "post", fake_post)
    assert client.embed(["а", "б"]) == [[1.0, 0.0], [1.0, 0.0]]


def test_clear_error_when_ollama_is_down(monkeypatch):
    monkeypatch.setattr(client.requests, "post", _offline)
    with pytest.raises(client.OllamaUnavailable, match="ollama serve"):
        client.chat([{"role": "user", "content": "привет"}])


# ---------- поиск новостей ----------
NEWS = pd.DataFrame({
    "date": pd.to_datetime(["2026-07-01", "2026-03-30", "2026-08-01"]),
    "url": ["https://a/ban", "https://a/fine", "https://a/future"],
    "title": ["Кыргызстан запретил экспорт топлива", "Штрафы за пропан", "Бензин подорожал"],
    "text": ["Запрет экспорта бензина", "Комитет оштрафовал фирмы", "Новость после скачка"],
})


def test_news_search_never_returns_news_after_spike(monkeypatch):
    monkeypatch.setattr(client.requests, "post", _offline)  # Ollama нет -> TF-IDF
    results = news_search.search_news("бензин запрет экспорта", before_date="2026-07-08", news=NEWS, top_k=10)
    assert results and all(r["date"] <= "2026-07-08" for r in results)
    assert "https://a/future" not in {r["url"] for r in results}


def test_news_search_requires_date():
    with pytest.raises(ValueError):
        news_search.search_news("бензин", before_date="", news=NEWS)


def test_news_search_with_embeddings(monkeypatch, tmp_path):
    monkeypatch.setattr(news_search, "CACHE_PATH", tmp_path / "news_embeddings.parquet")
    vectors = {"запрет": [1.0, 0.0], "штраф": [0.0, 1.0]}

    def fake_embed(texts):
        return [vectors["запрет"] if "запрет" in t.lower() else vectors["штраф"] for t in texts]

    monkeypatch.setattr(client, "embed", fake_embed)
    results = news_search.search_news("запрет экспорта", before_date="2026-07-08", news=NEWS)
    assert results[0]["url"] == "https://a/ban"
    assert (tmp_path / "news_embeddings.parquet").exists()  # кэш записан


# ---------- explainer ----------
@pytest.fixture
def offline_explainer(monkeypatch, tmp_path):
    """Факты — заглушка, новости — тестовый корпус, Ollama нет (поиск по TF-IDF)."""
    monkeypatch.setattr(explainer, "gather_facts", lambda *a: {"цена": {"индекс": "6%"}})
    monkeypatch.setattr(news_search, "load_news", lambda: NEWS)
    monkeypatch.setattr(client.requests, "post", _offline)
    monkeypatch.setattr(explainer, "CARDS_DIR", tmp_path)


def _fake_llm(causes: list[dict]):
    def fake_chat_json(messages, model_cls, system=None):
        if model_cls is explainer.Checklist:
            # модель отнесла все новости к честным причинам — дальше проверяет только verify_causes
            review = [{"number": n, "about": "", "category": "честная_причина"} for n in range(1, 4)]
            return explainer.Checklist(news_review=review, honest_causes=causes,
                                       behavior_signs=["объём ниже нормы"], missing_data=[])
        return explainer.Explanation(explanation="Текст.", explanation_uz="Matn.")
    return fake_chat_json


def test_explainer_keeps_real_source(monkeypatch, offline_explainer):
    cause = {"kind": "запрет_экспорта", "url": "https://a/ban", "date": "2026-07-01",
             "quote": "Запрет экспорта бензина", "explains_rise": True}
    monkeypatch.setattr(explainer, "chat_json", _fake_llm([cause]))
    card = explainer.explain_alert("ai92", "2026-07-06", "2026-07-08")
    assert card["verdict"] == "объяснено"
    assert card["explanation_uz"] == "Matn."
    assert "https://a/future" not in card["news_found"]  # новость после скачка не попала в поиск


def test_explainer_drops_invented_and_future_links(monkeypatch, offline_explainer):
    causes = [
        {"kind": "другое", "url": "https://invented.uz", "date": "2026-07-01", "quote": "...", "explains_rise": True},
        {"kind": "другое", "url": "https://a/future", "date": "2026-08-01", "quote": "...", "explains_rise": True},
    ]
    monkeypatch.setattr(explainer, "chat_json", _fake_llm(causes))
    card = explainer.explain_alert("ai92", "2026-07-06", "2026-07-08", save=False)
    assert card["verdict"] == "не объяснено"
    assert card["dropped_causes"] == 2
    assert all(c["url"] in card["news_found"] for c in card["causes"])


def test_explainer_accepts_news_number_instead_of_url(monkeypatch, offline_explainer):
    news = explainer.find_news("ai92", "2026-07-08")
    number = next(n for n, item in enumerate(news, start=1) if item["url"] == "https://a/ban")
    cause = {"kind": "запрет_экспорта", "url": f"[{number}]", "date": "2026-07-01", "quote": "...", "explains_rise": True}
    monkeypatch.setattr(explainer, "chat_json", _fake_llm([cause]))
    card = explainer.explain_alert("ai92", "2026-07-06", "2026-07-08", save=False)
    assert card["causes"][0]["url"] == "https://a/ban"


# ---------- «Спросить ИИ» ----------
FACTS = [{"товар": "Пропан", "неделя": "2026-11-23", "цена, млн сум/т": 9.1, "норма до, млн сум/т": 11.4,
          "необъяснённая часть цены": "0%", "тревога": "нет"}]


def test_ask_auto_mode_when_ollama_is_down(monkeypatch):
    monkeypatch.setattr(assistant, "latest_facts", lambda product=None: FACTS)
    monkeypatch.setattr(client.requests, "post", _offline)
    result = assistant.ask("Почему дорожает пропан?", "propane")
    assert result["mode"] == "auto" and "Пропан" in result["answer"]


def test_ask_llm_mode(monkeypatch):
    monkeypatch.setattr(assistant, "latest_facts", lambda product=None: FACTS)
    monkeypatch.setattr(client.requests, "post",
                        lambda url, json, timeout: FakeResponse({"message": {"content": " Цена в норме. "}}))
    assert assistant.ask("Как цена?", "propane") == {"answer": "Цена в норме.", "mode": "llm", "facts": FACTS}
