"""Пост в Telegram-канал: собирается без сети и без токена."""
import pandas as pd

from src.channel import telegram


def make_table():
    rows = []
    for week, price, high, idx in [("2026-11-16", 11.0e6, 11.5e6, 0.0), ("2026-11-23", 11.6e6, 11.4e6, 0.016)]:
        rows.append({"week": pd.Timestamp(week), "product": "propane", "price": price, "high": high,
                     "art_index": idx, "alert_public": ""})
    for week, price, high, idx in [("2026-11-16", 3.0e6, 3.1e6, 0.0), ("2026-11-23", 3.6e6, 3.2e6, 0.12)]:
        rows.append({"week": pd.Timestamp(week), "product": "wheat", "price": price, "high": high,
                     "art_index": idx, "alert_public": "индекс 12% вторую неделю подряд"})
    rows.append({"week": pd.Timestamp("2025-08-11"), "product": "flour", "price": 3.6e6, "high": 4.1e6,
                 "art_index": 0.0, "alert_public": ""})
    return pd.DataFrame(rows)


def test_status_thresholds_match_site():
    assert telegram.status(0.04)[0] == "🟢"
    assert telegram.status(0.05)[0] == "🟡"
    assert telegram.status(0.10)[0] == "🔴"


def test_post_lists_fresh_products_and_stale_ones():
    post = telegram.build_post(make_table(), posted={"flour": "2025-08-11"}, site_url="https://example.org")
    text = post["text"]
    assert "неделя с 23 ноября 2026" in text
    assert "Газ (пропан)</b> — 11,6 млн сум/т (+5,5% за неделю)" in text
    assert "2 из 100 сумов" in text
    assert "🔴 <b>Пшеница 3 класса</b>" in text and "⚠️ Индекс 12%" in text
    assert "Нет новых торгов: мука (с 11 августа 2025)" in text
    assert post["weeks"] == {"propane": "2026-11-23", "wheat": "2026-11-23"}


def test_buttons_link_to_product_pages():
    post = telegram.build_post(make_table(), posted={}, site_url="https://example.org/")
    urls = [b["url"] for row in post["buttons"] for b in row]
    assert "https://example.org/product/propane" in urls
    assert "https://example.org/product/wheat" in urls
    assert urls[-1] == "https://example.org"


def test_no_buttons_without_https_site():
    post = telegram.build_post(make_table(), posted={}, site_url="http://localhost:3000")
    assert post["buttons"] == []


def test_first_post_skips_products_without_trades_this_week():
    post = telegram.build_post(make_table(), posted={}, site_url=None)
    assert "Мука 1 сорт" not in post["text"]
    assert "Нет новых торгов: мука (с 11 августа 2025)" in post["text"]
    assert set(post["weeks"]) == {"propane", "wheat"}


def test_nothing_to_post_when_weeks_already_published():
    posted = {"propane": "2026-11-23", "wheat": "2026-11-23", "flour": "2025-08-11"}
    assert telegram.build_post(make_table(), posted, "https://example.org") is None
