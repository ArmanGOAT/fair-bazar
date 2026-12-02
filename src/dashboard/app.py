"""Демо для питча. Запуск: streamlit run src/dashboard/app.py"""
import json
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[2]))  # чтобы работал import src.*

import streamlit as st

from src.config import CARDS_DIR, PRODUCTS
from src.pipelines.storage import load_table

st.set_page_config(page_title="Fair Bazar", layout="wide")
st.title("Fair Bazar — индекс искусственной цены")
st.caption("Индекс — часть цены, которую не объясняют мировые цены, курс, доставка и сезон. Это не обвинение.")

product = st.selectbox("Товар", list(PRODUCTS), format_func=lambda key: PRODUCTS[key]["name"])
table = load_table("index_table")
data = table[table["product"] == product].sort_values("week").set_index("week")
last = data.iloc[-1]

col1, col2, col3 = st.columns(3)
col1.metric("Цена, сум/т", f"{last['price']:,.0f}")
col2.metric("Справедливый коридор", f"{last['low']:,.0f} – {last['high']:,.0f}")
col3.metric("Индекс недели", f"{last['art_index']:.1%}")

st.subheader("Цена и справедливый коридор")
st.line_chart(data[["price", "low", "mid", "high"]])

st.subheader("Индекс искусственной цены")
st.bar_chart(data["art_index"])

st.subheader("Тревоги (для регулятора)")
st.dataframe(data[data["alert_regulator"] != ""][["price", "high", "art_index", "alert_regulator"]].tail(10))

st.subheader("Продавцы (только для регулятора)")
try:
    shares = load_table("seller_shares")
    flags = load_table("seller_flags")
    col_left, col_right = st.columns(2)
    col_left.write("Доля рынка за 4 недели")
    col_left.dataframe(shares[shares["product"] == product][["seller", "offered_t", "share"]])
    col_right.write("Флаги")
    col_right.dataframe(flags[flags["product"] == product][["seller", "flag", "details"]])
except FileNotFoundError:
    st.info("Истории заявок пока нет")

st.subheader("Карточки LLM")
for path in sorted(CARDS_DIR.glob(f"{product}_*.json"), reverse=True)[:3]:
    card = json.loads(path.read_text(encoding="utf-8"))
    with st.expander(f"{card['week']} — {card['verdict']}"):
        st.write(card["explanation"])
        st.json(card["causes"])
