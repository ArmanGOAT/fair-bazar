"""Тесты разбора дайджестов uzex.uz на синтетическом HTML (без сети)."""
import pandas as pd

from src.pipelines.digests import parse_digest


def make_html(title: str, paragraphs: list[str], pub: str = "<strong>31</strong><span>01.2022</span>") -> str:
    body = "".join(f"<p>{p}</p>" for p in paragraphs)
    return (f"<html><head><title>{title} | Новости | UzEx.uz</title></head><body>{pub}"
            f"<div><strong>Версия для печати</strong></div>{body}<div>Источник</div></body></html>")


GAS = [
    "<strong>Сжиженный газ</strong>",
    "В ходе прошедшей недели на продажу было выставлено 6 292,0 тонн сжиженного газа, из которых "
    "реализовано 5 982,0 тонн, или 95,1%. Ежедневно на биржевых торгах приняли участие в среднем 173 покупателя.",
    "За рассматриваемый период ежедневная средняя цена на сжиженный газ понизилась с 2 890,4 тыс. сумов "
    "до 2 649,9 тыс. сумов за тонну, или на 8,3%.",
]
FLOUR = [
    "<strong>Мука</strong>",
    "На торгах реализован весь объем: реализовано 21&nbsp;294,0 тонн муки. Ежедневно в среднем 4 259,0 тонн/день, "
    "146 покупателей ежедневно.",
]


def test_gas_offered_sold_share():
    rows = parse_digest(make_html("Недельный дайжест UZEX (24 января – 30 января)", GAS))
    assert len(rows) == 1
    r = rows[0]
    assert r["product"] == "propane"
    assert r["offered_t"] == 6292.0 and r["sold_t"] == 5982.0
    assert r["sold_share"] == 0.951 and r["buyers_per_day"] == 173
    assert r["price_from"] == 2890400.0 and r["price_to"] == 2649900.0


def test_flour_full_volume_and_nbsp():
    rows = parse_digest(make_html("Недельный дайжест UZEX (23 ноября – 29 ноября 2026)", FLOUR,
                                  "<strong>30</strong><span>11.2026</span>"))
    r = rows[0]
    assert r["product"] == "flour"
    assert r["sold_t"] == 21294.0 and r["sold_share"] == 1.0
    assert r["buyers_per_day"] == 146 and r["offered_t"] is None


def test_numbers_do_not_leak_between_products():
    rows = parse_digest(make_html("Недельный дайжест UZEX (24 января – 30 января)", GAS + FLOUR))
    by = {r["product"]: r for r in rows}
    assert set(by) == {"propane", "flour"}
    assert by["propane"]["buyers_per_day"] == 173 and by["flour"]["buyers_per_day"] == 146


def test_week_is_monday_and_year_sources():
    # год из даты публикации: 24 января 2022 — понедельник
    r1 = parse_digest(make_html("Недельный дайжест UZEX (24 января – 30 января)", GAS))[0]
    assert r1["week"] == pd.Timestamp("2022-01-24")
    # старт в середине недели -> понедельник; год в заголовке; английский формат
    r2 = parse_digest(make_html("Weekly digest of UZEX 8-10 March 2023", GAS))[0]
    assert r2["week"] == pd.Timestamp("2023-03-06")
    # период начинается в декабре, публикация в январе -> прошлый год
    r3 = parse_digest(make_html("Недельный дайжест UZEX (28 декабря – 3 января)", GAS,
                                "<strong>4</strong><span>01.2022</span>"))[0]
    assert r3["week"] == pd.Timestamp("2021-12-27")
