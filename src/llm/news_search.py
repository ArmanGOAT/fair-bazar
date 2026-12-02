"""Поиск по своему корпусу новостей с жёстким фильтром по дате.

Фильтр задаёт код, а не LLM: в бэктесте агент не должен «знать будущее»
(например, решение Комитета от 30.03.2026, разбирая декабрь 2025).
Сейчас TF-IDF; позже можно заменить на эмбеддинги multilingual-e5.
"""
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from src.config import EXTERNAL_DIR


def load_news() -> pd.DataFrame:
    """data/external/news.csv: date, url, title, text."""
    return pd.read_csv(EXTERNAL_DIR / "news.csv", parse_dates=["date"])


def search_news(query: str, before_date: str, news: pd.DataFrame | None = None, top_k: int = 5) -> list[dict]:
    if news is None:
        news = load_news()
    past = news[news["date"] <= pd.Timestamp(before_date)].reset_index(drop=True)
    if past.empty:
        return []

    texts = (past["title"].fillna("") + " " + past["text"].fillna("")).tolist()
    matrix = TfidfVectorizer().fit_transform(texts + [query])
    scores = cosine_similarity(matrix[-1], matrix[:-1]).ravel()

    results = []
    for i in scores.argsort()[::-1][:top_k]:
        if scores[i] <= 0:
            continue
        row = past.iloc[i]
        results.append({
            "url": row["url"],
            "date": row["date"].strftime("%Y-%m-%d"),
            "title": row["title"],
            "snippet": str(row["text"])[:500],
        })
    return results
