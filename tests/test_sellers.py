"""Тесты проверок продавцов: доля рынка, крупный/мелкий продавец, обязанность продавать."""
import pandas as pd

from src.models import sellers

DAY = pd.Timestamp("2026-11-27")


def make_lots(rows):
    return pd.DataFrame(rows, columns=["date", "product", "seller", "volume_t", "start_price"])


def test_seller_shares():
    lots = make_lots([(DAY, "gas", "A", 50, 1), (DAY, "gas", "B", 30, 1), (DAY, "gas", "C", 20, 1)])
    shares = sellers.seller_shares(lots).set_index("seller")["share"]
    assert shares["A"] == 0.5
    assert shares["C"] == 0.2


def test_big_seller_flagged_small_seller_not():
    features = pd.DataFrame({
        "date": [DAY, DAY], "product": ["gas", "gas"], "seller": ["Big", "Small"],
        "start_gap": [0.25, 0.25], "sync_share": [0.2, 0.2],
    })
    shares = pd.DataFrame({"product": ["gas", "gas"], "seller": ["Big", "Small"], "share": [0.6, 0.05]})
    flags = sellers.price_flags(features, shares)
    assert flags["seller"].tolist() == ["Big"]
    assert flags["flag"].tolist() == ["крупный_продавец"]


def test_many_sellers_raising_together_flagged():
    features = pd.DataFrame({
        "date": [DAY], "product": ["gas"], "seller": ["Small"], "start_gap": [0.2], "sync_share": [0.75],
    })
    shares = pd.DataFrame({"product": ["gas"], "seller": ["Small"], "share": [0.05]})
    flags = sellers.price_flags(features, shares)
    assert flags["flag"].tolist() == ["синхронный_рост"]


def test_obligation_not_offered_and_fake_price():
    lots = make_lots([
        (DAY, "flour", "ООО «Мельница-1»", 100, 3_500_000),   # норма
        (DAY, "flour", "ООО «Мельница-2»", 100, 5_000_000),   # выше всех сделок
    ])
    deals = pd.DataFrame({"date": [DAY], "product": ["flour"], "price": [3_700_000]})
    obligated = pd.DataFrame({"product": ["flour"] * 3, "seller": ["Мельница-1", "Мельница-2", "Мельница-3"]})
    flags = sellers.obligation_flags(lots, deals, obligated).set_index("seller")["flag"]
    assert "Мельница-1" not in flags
    assert flags["Мельница-2"] == "нереальная_цена"
    assert flags["Мельница-3"] == "не_выставил"
