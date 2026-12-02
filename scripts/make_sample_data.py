"""Синтетические данные, чтобы весь проект запускался до сбора реальных.

ВНИМАНИЕ: все цифры, продавцы и новости ВЫДУМАНЫ. Не использовать в питче.
    python -m scripts.make_sample_data
"""
import numpy as np
import pandas as pd

from src.config import EXTERNAL_DIR, GOLDEN_DIR
from src.pipelines.storage import save_table

rng = np.random.default_rng(42)
WEEKS = pd.date_range("2016-01-04", "2026-11-23", freq="W-MON")
N = len(WEEKS)

# товар: мировая цена $/т, доставка $/т, обычная наценка (лог), объём выставления т/нед
SETUP = {
    "propane": {"world": 450, "transport": 80, "premium": 0.05, "offered": 20000},
    "ai92": {"world": 800, "transport": 60, "premium": 0.04, "offered": 50000},
    "flour": {"world": 250, "transport": 40, "premium": 0.06, "offered": 80000},
}


def between(start: str, end: str) -> np.ndarray:
    return (WEEKS >= pd.Timestamp(start)) & (WEEKS <= pd.Timestamp(end))


def make_fx() -> pd.DataFrame:
    drift = np.exp(np.cumsum(rng.normal(0.0008, 0.003, N)))
    usd = np.where(WEEKS < pd.Timestamp("2017-09-04"), 4000.0, 8000.0) * drift
    return pd.DataFrame({
        "week": WEEKS, "usd_uzs": usd,
        "rub_uzs": usd / rng.normal(75, 3, N), "kzt_uzs": usd / rng.normal(460, 10, N),
    })


def make_product(product: str, fx: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    s = SETUP[product]
    week_of_year = WEEKS.isocalendar().week.to_numpy().astype(float)
    season = 0.10 * np.cos(2 * np.pi * (week_of_year - 2) / 52) if product == "propane" else 0.0
    world = s["world"] * np.exp(np.cumsum(rng.normal(0, 0.02, N))) * (1 + season)
    if product == "ai92":
        world = world * np.where(WEEKS >= pd.Timestamp("2026-07-06"), 1.20, 1.0)  # честный шок

    parity = (world + s["transport"]) * 1.12 * fx["usd_uzs"].to_numpy()
    log_premium = s["premium"] + rng.normal(0, 0.03, N)
    offered = s["offered"] * rng.normal(1, 0.08, N)
    sold_share = np.clip(rng.normal(0.8, 0.05, N), 0, 1)
    buyers = rng.poisson(60, N).astype(float)

    if product == "propane":  # манипуляция: старт вверх, объём вниз; потом потолок
        rise = between("2025-11-03", "2026-01-11")
        log_premium = log_premium + rise * 0.25
        offered = offered * np.where(rise, 0.6, 1.0)
        sold_share = np.where(rise, 0.97, sold_share)
        log_premium = log_premium - between("2026-01-12", "2026-03-31") * 0.08
    if product == "flour":  # фиктивное предложение: выставлено много, продано мало
        fake = between("2026-03-16", "2026-04-26")
        log_premium = log_premium + fake * 0.15
        sold_share = np.where(fake, 0.3, sold_share)

    prices = pd.DataFrame({
        "week": WEEKS, "product": product, "price": parity * np.exp(log_premium),
        "offered_t": offered, "sold_t": offered * sold_share, "buyers": buyers,
    })
    world_df = pd.DataFrame({"week": WEEKS, "product": product, "world_price_usd": world, "transport_usd": s["transport"]})
    return prices, world_df


def make_lots_and_deals() -> tuple[pd.DataFrame, pd.DataFrame]:
    """Пропан: «Альфа Газ» крупный (~50% рынка) и с 20.11 поднимает старт и урезает объём.
    Мука: «Мельница-2» с 23.11 выставляет по нереальной цене, «Мельница-3» перестала выставлять."""
    days = pd.bdate_range("2026-10-26", "2026-11-27")
    last_week = pd.Timestamp("2026-11-23")
    # товар: базовая цена, {продавец: множитель объёма}
    markets = {
        "propane": (11_500_000, {"ООО «Альфа Газ»": 3, "ООО «Бета Газ»": 1, "MChJ «Gamma Gaz»": 1, "ООО «Дельта Трейд»": 1}),
        "flour": (3_600_000, {"ООО «Мельница-1»": 1, "ООО «Мельница-2»": 1, "ООО «Мельница-3»": 1}),
    }
    names = {"propane": "Сжиженный газ (пропан)", "flour": "Мука пшеничная 1 сорт"}
    lots, deals = [], []
    for day in days:
        for product, (base_price, sellers) in markets.items():
            base = base_price * rng.normal(1, 0.01)
            for seller, size in sellers.items():
                start_mult = rng.normal(0.98, 0.02)
                volume_mult = size
                if seller == "ООО «Альфа Газ»" and day >= pd.Timestamp("2026-11-20"):
                    start_mult, volume_mult = 1.25, size * 0.5
                if seller == "ООО «Мельница-2»" and day >= last_week:
                    start_mult = 1.3
                if seller == "ООО «Мельница-3»" and day >= last_week:
                    continue  # не выставила товар
                for _ in range(rng.integers(1, 4)):
                    lots.append({"date": day, "product": product, "seller": seller, "warehouse": "Склад 1",
                                 "volume_t": rng.uniform(20, 60) * volume_mult, "start_price": base * start_mult,
                                 "lot_name": f"{names[product]} {seller}"})
            for _ in range(rng.integers(5, 12)):
                deals.append({"date": day, "product": product, "price": base * rng.normal(1.01, 0.01),
                              "volume_t": rng.uniform(20, 60)})
    return pd.DataFrame(lots), pd.DataFrame(deals)


def make_obligated() -> pd.DataFrame:
    """Пример списка продавцов, обязанных выставлять товар. Реальный список заполнить вручную."""
    return pd.DataFrame([
        {"product": "flour", "seller": f"Мельница-{i}", "note": "пример: мука из госзерна"} for i in (1, 2, 3)
    ])


def make_news() -> pd.DataFrame:
    items = [
        ("2025-12-20", "Цены на сжиженный газ на бирже продолжают расти", "Цена пропана выросла за месяц, объёмы на торгах снизились."),
        ("2026-01-11", "Введён потолок цены на пропан", "С 12 января действует предельная цена на сжиженный газ."),
        ("2026-03-30", "Комитет признал фирмы нарушителями на рынке пропана", "Решение по делу о ценах на сжиженный газ."),
        ("2026-04-07", "Предприятия отстранены от торгов мукой", "Нарушения при выставлении муки из госзерна."),
        ("2026-07-03", "Соседняя страна запретила экспорт бензина и дизеля", "Запрет экспорта топлива бессрочный, бензин АИ-92 дорожает."),
        ("2026-11-18", "Плановый ремонт на НПЗ региона", "Пример новости о ремонте завода."),
    ]
    return pd.DataFrame([
        {"date": d, "url": f"https://example.com/news/{i}", "title": f"[синтетика] {t}", "text": x}
        for i, (d, t, x) in enumerate(items, start=1)
    ])


def make_golden() -> None:
    GOLDEN_DIR.mkdir(parents=True, exist_ok=True)
    lots_path = GOLDEN_DIR / "lots_labeled.csv"
    if not lots_path.exists():  # шаблон: замените на 100 реальных размеченных лотов
        pd.DataFrame([
            {"lot_name": "Сжиженный газ ООО «Альфа Газ» склад 1", "seller": "Альфа Газ", "product": "propane"},
            {"lot_name": "Автобензин АИ-92 MChJ «Gamma Neft»", "seller": "Gamma Neft", "product": "ai92"},
            {"lot_name": "Мука пшеничная 1 сорт ООО «Мельница Пример»", "seller": "Мельница Пример", "product": "flour"},
            {"lot_name": "Propan MChJ \"Beta Gaz\" ombor 2", "seller": "Beta Gaz", "product": "propane"},
            {"lot_name": "Bug'doy uni 1-nav «Un Misol» MChJ", "seller": "Un Misol", "product": "flour"},
        ]).to_csv(lots_path, index=False)
    episodes_path = GOLDEN_DIR / "episodes.csv"
    if not episodes_path.exists():  # реальные эпизоды для проверки LLM. TODO: уточнить даты
        pd.DataFrame([
            {"product": "propane", "week": "2025-12-15", "spike_date": "2025-12-19", "true_verdict": "не объяснено", "note": "дело Комитета 30.03.2026"},
            {"product": "flour", "week": "2026-04-06", "spike_date": "2026-04-07", "true_verdict": "не объяснено", "note": "29 предприятий отстранены"},
            {"product": "ai92", "week": "2026-07-06", "spike_date": "2026-07-08", "true_verdict": "объяснено", "note": "запрет экспорта в Кыргызстане"},
            {"product": "propane", "week": "2026-09-21", "spike_date": "2026-09-21", "true_verdict": "?", "note": "слепой тест: разметить вручную"},
        ]).to_csv(episodes_path, index=False)


def main() -> None:
    EXTERNAL_DIR.mkdir(parents=True, exist_ok=True)
    fx = make_fx()
    prices, world = [], []
    for product in SETUP:
        p, w = make_product(product, fx)
        prices.append(p)
        world.append(w)
    events = pd.DataFrame({"week": WEEKS, "product": "ai92", "export_ban": (WEEKS >= pd.Timestamp("2026-07-06")).astype(int)})

    save_table(pd.concat(prices, ignore_index=True), "weekly_prices")
    fx.to_csv(EXTERNAL_DIR / "fx.csv", index=False)
    pd.concat(world, ignore_index=True).to_csv(EXTERNAL_DIR / "world_prices.csv", index=False)
    events.to_csv(EXTERNAL_DIR / "events.csv", index=False)
    make_news().to_csv(EXTERNAL_DIR / "news.csv", index=False)
    make_obligated().to_csv(EXTERNAL_DIR / "obligated_sellers.csv", index=False)
    lots, deals = make_lots_and_deals()
    save_table(lots, "lots")
    save_table(deals, "deals")
    make_golden()
    print("[sample] синтетические данные готовы в data/")


if __name__ == "__main__":
    main()
