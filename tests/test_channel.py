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


def test_first_run_posts_every_product_and_marks_ones_without_trades():
    posts = telegram.build_posts(make_table(), posted={}, site_url=None)
    assert [(p["product"], p["stale"]) for p in posts] == [("propane", False), ("wheat", False), ("flour", True)]
    flour = posts[2]
    assert flour["card"]["status"] == "stale"
    assert "Un: savdo bölmagan" in flour["caption"] and "Мука: нет новых торгов" in flour["caption"]
    assert "Последние торги: неделя с 11 августа 2025" in flour["caption"]
    assert flour["caption"].index("Un: savdo") < flour["caption"].index("Мука: нет")


def test_new_product_without_trades_this_week_is_posted_once():
    posted = {"propane": "2026-11-23", "wheat": "2026-11-23"}
    assert [p["product"] for p in telegram.build_posts(make_table(), posted, None)] == ["flour"]
    posted["flour"] = "2025-08-11"
    assert telegram.build_posts(make_table(), posted, None) == []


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
    posted = {"propane": "2026-11-23", "flour": "2025-08-11"}
    posts = telegram.build_posts(make_table(), posted=posted, site_url=None)
    assert [p["product"] for p in posts] == ["wheat"]


def test_card_renders_png():
    post = telegram.build_posts(make_table(), posted={}, site_url=None)[1]
    png = draw_card(post["card"])
    assert png[:8] == b"\x89PNG\r\n\x1a\n" and len(png) > 10_000


def test_old_state_format_is_read_as_posted(tmp_path):
    path = tmp_path / "state.json"
    path.write_text('{"propane": "2026-11-23"}', encoding="utf-8")
    assert telegram.load_state(path) == {"posted": {"propane": "2026-11-23"}, "messages": {}}


def test_replace_deletes_old_posts_and_reposts_with_new_link(tmp_path, monkeypatch):
    state_path = tmp_path / "state.json"
    telegram.save_state({"posted": {"propane": "2026-11-23", "wheat": "2026-11-23"},
                         "messages": {"propane": [10], "wheat": [11, 7]}}, state_path)
    monkeypatch.setattr(telegram, "STATE_PATH", state_path)
    monkeypatch.setattr(telegram.load_state, "__defaults__", (state_path,))
    monkeypatch.setattr(telegram.save_state, "__defaults__", (state_path,))
    monkeypatch.setattr(telegram, "load_table", lambda name: make_table())
    deleted, sent = [], []
    monkeypatch.setattr(telegram, "delete_message",
                        lambda mid, token, chat: deleted.append(mid) or ("message to delete not found" if mid == 7 else None))

    def fake_send(png, text, buttons, token, chat):
        sent.append(buttons[0][0]["url"])
        return 100 + len(sent)
    monkeypatch.setattr(telegram, "send_photo", fake_send)

    count = telegram.run("token", "@channel", "https://new.example", replace=True)

    assert sorted(deleted) == [7, 10, 11]
    assert count == 3  # после замены — все товары, мука серой карточкой
    assert sent == ["https://new.example/product/propane", "https://new.example/product/wheat",
                    "https://new.example/product/flour"]
    assert telegram.load_state(state_path)["messages"] == {"propane": [101], "wheat": [102], "flour": [103]}
