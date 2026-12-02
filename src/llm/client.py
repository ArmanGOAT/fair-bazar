"""Клиент локальной Ollama: чат, чат со строгой схемой JSON и эмбеддинги. Внешних API нет.

Перед запуском:  ollama serve   (и один раз: ollama pull gemma3:12b, ollama pull bge-m3)
"""
from typing import TypeVar

import requests
from pydantic import BaseModel, ValidationError

from src.config import EMBED_MODEL, LLM_MODEL, LLM_TIMEOUT, OLLAMA_URL

Model = TypeVar("Model", bound=BaseModel)


class OllamaUnavailable(RuntimeError):
    """Ollama не запущена или не отвечает."""


def _post(path: str, payload: dict) -> dict:
    """POST в Ollama. Понятная ошибка, если сервер не запущен."""
    try:
        response = requests.post(f"{OLLAMA_URL}{path}", json=payload, timeout=LLM_TIMEOUT)
    except (requests.ConnectionError, requests.Timeout) as error:
        raise OllamaUnavailable(f"Ollama недоступна по адресу {OLLAMA_URL}. Запустите: ollama serve") from error
    if response.status_code == 404 and "not found" in response.text:
        raise OllamaUnavailable(f"Модель не скачана: {response.text}. Запустите: ollama pull {payload.get('model')}")
    response.raise_for_status()
    return response.json()


def is_available() -> bool:
    """True, если Ollama отвечает (быстрая проверка, 2 секунды)."""
    try:
        return requests.get(f"{OLLAMA_URL}/api/tags", timeout=2).ok
    except requests.RequestException:
        return False


def chat(messages: list[dict], system: str | None = None, schema: type[BaseModel] | None = None,
         model: str = LLM_MODEL) -> str:
    """Ответ модели одним текстом. Если передана pydantic-схема — модель обязана вернуть JSON по ней."""
    if system:
        messages = [{"role": "system", "content": system}] + messages
    payload = {"model": model, "messages": messages, "stream": False, "options": {"temperature": 0}}
    if schema is not None:
        payload["format"] = schema.model_json_schema()
    return _post("/api/chat", payload)["message"]["content"]


def chat_json(messages: list[dict], model_cls: type[Model], system: str | None = None) -> Model:
    """Как chat, но сразу проверяет ответ схемой. При ошибке — один повтор с текстом ошибки."""
    answer = chat(messages, system=system, schema=model_cls)
    try:
        return model_cls.model_validate_json(answer)
    except ValidationError as error:
        retry = messages + [
            {"role": "assistant", "content": answer},
            {"role": "user", "content": f"Ответ не прошёл проверку схемы: {error}. Верни исправленный JSON."},
        ]
        return model_cls.model_validate_json(chat(retry, system=system, schema=model_cls))


def embed(texts: list[str]) -> list[list[float]]:
    """Эмбеддинги текстов моделью EMBED_MODEL (bge-m3)."""
    if not texts:
        return []
    return _post("/api/embed", {"model": EMBED_MODEL, "input": texts})["embeddings"]
