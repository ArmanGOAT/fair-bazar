"""Посты в Telegram-канал: собираются без сети и без токена."""
import pandas as pd

from src.channel import telegram
from src.channel.card import draw_card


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
    assert telegram.status(0.04) == "green"
    assert telegram.status(0.05) == "yellow"
    assert telegram.status(0.10) == "red"


def test_one_post_per_product_traded_this_week():
    posts = telegram.build_posts(make_table(), posted={}, site_url=None)
    assert [p["product"] for p in posts] == ["propane", "wheat"]  # мука не торговалась — поста нет


def test_caption_uzbek_first_then_russian():
    post = telegram.build_posts(make_table(), posted={}, site_url=None)[0]
    text = post["caption"]
    uz, ru = text.index("Gaz adolatli narxda"), text.index("Газ по честной цене")
    assert uz < ru
    assert "Hozir 11,6 mln söm tonnasi · me’yor 11,4 mln gaça (+5,5% bir haftada)" in text
    assert "Narxning har 100 sömidan 2 sömi" in text
    assert "Сейчас 11,6 млн сум за тонну · норма до 11,4 млн (+5,5% за неделю)" in text
    assert len(text) <= 1024


def test_red_product_has_alert_in_russian_block():
    post = telegram.build_posts(make_table(), posted={}, site_url=None)[1]
    assert "Buğdoy me’yordan qimmat" in post["caption"]
    assert "Пшеница дороже нормы" in post["caption"]
    assert "⚠️ Индекс 12%" in post["caption"]
    assert post["card"]["status"] == "red" and post["card"]["extra"] == 12


def test_button_links_to_product_page_only_with_https():
    posts = telegram.build_posts(make_table(), posted={}, site_url="https://example.org/")
    assert posts[0]["buttons"][0][0]["url"] == "https://example.org/product/propane"
    assert telegram.build_posts(make_table(), posted={}, site_url="http://localhost:3000")[0]["buttons"] == []


def test_already_published_weeks_are_skipped():
    posts = telegram.build_posts(make_table(), posted={"propane": "2026-11-23"}, site_url=None)
    assert [p["product"] for p in posts] == ["wheat"]


def test_card_renders_png():
    post = telegram.build_posts(make_table(), posted={}, site_url=None)[1]
    png = draw_card(post["card"])
    assert png[:8] == b"\x89PNG\r\n\x1a\n" and len(png) > 10_000
