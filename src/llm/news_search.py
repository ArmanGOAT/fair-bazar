"""Поиск по корпусу новостей data/manual/news.csv (date, url, title, text).

Главное правило: фильтр по дате ставит КОД, а не LLM. При разборе скачка 19.12.2025 поиск не видит
новость от 30.03.2026 — иначе модель «объяснит» прошлое будущим.

Поиск по смыслу: эмбеддинги bge-m3 (Ollama) + косинусная близость. Эмбеддинги новостей кэшируются
в data/processed/news_embeddings.parquet по url. Если Ollama не запущена — старый поиск TF-IDF.
"""
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from src.config import EMBED_MODEL, MANUAL_DIR, PROCESSED_DIR
from src.llm import client

CACHE_PATH = PROCESSED_DIR / "news_embeddings.parquet"
MIN_SCORE = 0.3  # ниже этой близости эмбеддингов новость считаем не относящейся к запросу [ОЦЕНКА]


def load_news() -> pd.DataFrame:
    return pd.read_csv(MANUAL_DIR / "news.csv", parse_dates=["date"])


def _doc_text(news: pd.DataFrame) -> pd.Series:
    return news["title"].fillna("") + ". " + news["text"].fillna("")


def news_embeddings(news: pd.DataFrame) -> np.ndarray:
    """Эмбеддинги новостей в порядке строк news. Новые считаются в Ollama, старые берутся из кэша."""
    cache = pd.read_parquet(CACHE_PATH) if CACHE_PATH.exists() else pd.DataFrame(columns=["url", "model", "text", "vector"])
    texts = _doc_text(news)
    # Кэш действителен, только если совпали url, модель и сам текст (новость могли поправить руками)
    known = {(row.url, row.model, row.text): row.vector for row in cache.itertuples()}
    missing = [i for i, (url, text) in enumerate(zip(news["url"], texts)) if (url, EMBED_MODEL, text) not in known]
    if missing:
        vectors = client.embed([texts.iloc[i] for i in missing])
        new_rows = pd.DataFrame({
            "url": [news["url"].iloc[i] for i in missing], "model": EMBED_MODEL,
            "text": [texts.iloc[i] for i in missing], "vector": vectors,
        })
        cache = pd.concat([cache[~cache["url"].isin(new_rows["url"])], new_rows], ignore_index=True)
        CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
        cache.to_parquet(CACHE_PATH, index=False)
        known = {(row.url, row.model, row.text): row.vector for row in cache.itertuples()}
    return np.array([known[(url, EMBED_MODEL, text)] for url, text in zip(news["url"], texts)], dtype=float)


def _scores_embeddings(query: str, news: pd.DataFrame) -> np.ndarray:
    docs = news_embeddings(news)
    query_vector = np.array(client.embed([query])[0], dtype=float).reshape(1, -1)
    scores = cosine_similarity(query_vector, docs)[0]
    return np.where(scores >= MIN_SCORE, scores, 0.0)


def _scores_tfidf(query: str, news: pd.DataFrame) -> np.ndarray:
    vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5))
    matrix = vectorizer.fit_transform(_doc_text(news))
    return cosine_similarity(vectorizer.transform([query]), matrix)[0]


def search_news(query: str, before_date: str, news: pd.DataFrame | None = None, top_k: int = 5,
                use_embeddings: bool = True) -> list[dict]:
    """Новости, опубликованные не позже before_date, по убыванию близости к запросу.

    before_date обязателен: без него поиск не запускается.
    """
    if not before_date:
        raise ValueError("before_date обязателен: поиск видит только новости до даты скачка")
    news = load_news() if news is None else news
    news = news[news["date"] <= pd.Timestamp(before_date)].reset_index(drop=True)
    if news.empty:
        return []

    scores = None
    if use_embeddings:
        try:
            scores = _scores_embeddings(query, news)
        except client.OllamaUnavailable:
            scores = None  # Ollama не запущена — ищем по-старому
    if scores is None:
        scores = _scores_tfidf(query, news)

    order = np.argsort(scores)[::-1][:top_k]
    return [
        {
            "url": news.loc[i, "url"],
            "date": news.loc[i, "date"].strftime("%Y-%m-%d"),
            "title": news.loc[i, "title"],
            "snippet": str(news.loc[i, "text"])[:500],
            "score": round(float(scores[i]), 3),
        }
        for i in order
        if scores[i] > 0
    ]
