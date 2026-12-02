"""Экраны для людей по docs/frontend.md. Запуск: streamlit run src/dashboard/app.py

Экран 1 — главная со светофорами. Экран 2 — товар: вердикт, полоска «из чего цена»,
график, объяснение, кнопки. Регуляторский экран пока не сделан (нужен пароль).
Если таблицы index_table ещё нет, показываем демо-данные с пометкой.
"""
import json
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[2]))  # чтобы работал import src.*

import pandas as pd
import streamlit as st

from src.config import CARDS_DIR, PRODUCTS
from src.pipelines.storage import load_table

# ---------- тексты RU / UZ ----------
# Узбекский перевод черновой: перед показом проверить носителем.
T = {
    "ru": {
        "title": "Цена честная?",
        "week": "Неделя",
        "demo": "Демо-данные: таблица index_table ещё не собрана пайплайном",
        "cards_title": "Нажмите на товар, чтобы узнать подробнее",
        "verdict_ok": "Цена в норме",
        "verdict_watch": "Присматриваемся",
        "verdict_high": "Цена завышена",
        "per100": "Из каждых 100 сумов цены {x} — непонятно за что",
        "now": "Сейчас",
        "norm_upto": "норма до",
        "split": "Из чего цена",
        "normal": "нормально",
        "excess": "лишнее",
        "chart": "Цена на бирже и нормальный уровень",
        "price_line": "Цена на бирже",
        "band": "Нормальный уровень",
        "why": "Почему",
        "why_fallback": "Пока нет разбора от ИИ по этой неделе. Мы проверяем новости и причины роста.",
        "overpay": "Ваша семья переплатила около {x} сумов за месяц",
        "overpay_hint": "Оценка приблизительная, зависит от вашего расхода.",
        "subscribe": "Подписаться в Telegram",
        "complain": "Пожаловаться",
        "complain_text": "Прошу проверить рост цены на {product} на бирже за неделю {week}. Текущая цена {price} сум/т при нормальном уровне до {norm} сум/т.",
        "back": "← Все товары",
        "lang": "Язык",
    },
    "uz": {
        "title": "Narx adolatlimi?",
        "week": "Hafta",
        "demo": "Demo ma'lumot: index_table jadvali hali yig'ilmagan",
        "cards_title": "Batafsil ko'rish uchun mahsulotni bosing",
        "verdict_ok": "Narx me'yorda",
        "verdict_watch": "Kuzatuvda",
        "verdict_high": "Narx oshirilgan",
        "per100": "Har 100 so'mdan {x} tasi tushuntirilmaydi",
        "now": "Hozir",
        "norm_upto": "me'yor",
        "split": "Narx nimadan iborat",
        "normal": "me'yoriy",
        "excess": "ortiqcha",
        "chart": "Birja narxi va me'yoriy daraja",
        "price_line": "Birja narxi",
        "band": "Me'yoriy daraja",
        "why": "Sabab",
        "why_fallback": "Bu hafta uchun sun'iy intellekt tahlili hali yo'q.",
        "overpay": "Oilangiz oyiga taxminan {x} so'm ortiqcha to'ladi",
        "overpay_hint": "Taxminiy baho, sarfingizga bog'liq.",
        "subscribe": "Telegramga obuna",
        "complain": "Shikoyat qilish",
        "complain_text": "{product} narxining bir hafta ichida ({week}) birjada oshishini tekshirishingizni so'raymiz. Joriy narx {price} so'm/t, me'yoriy daraja {norm} so'm/t gacha.",
        "back": "← Barcha mahsulotlar",
        "lang": "Til",
    },
}

# Пороги светофора: доля «лишнего» в цене. Значения предварительные, согласовать с командой.
GREEN_MAX = 0.05
YELLOW_MAX = 0.15
COLOR = {"green": "#2e9e5b", "yellow": "#e0a100", "red": "#d64545"}


def status_of(index: float) -> str:
    if index < GREEN_MAX:
        return "green"
    if index < YELLOW_MAX:
        return "yellow"
    return "red"


def verdict_text(status: str, t: dict) -> str:
    return {"green": t["verdict_ok"], "yellow": t["verdict_watch"], "red": t["verdict_high"]}[status]


@st.cache_data
def load_index() -> tuple[pd.DataFrame, bool]:
    """Возвращает (таблица, это_демо)."""
    try:
        return load_table("index_table"), False
    except FileNotFoundError:
        return demo_table(), True


def demo_table() -> pd.DataFrame:
    """Демо-данные только для проверки вёрстки. В выводе помечаются как демо."""
    weeks = pd.date_range(end="2026-11-30", periods=12, freq="W-MON")
    rows = []
    for key, base, shape in [("propane", 8.0e6, 0.14), ("ai92", 11.0e6, 0.02), ("flour", 6.0e6, 0.06)]:
        for i, w in enumerate(weeks):
            low, high = base * 0.95, base * 1.05
            price = base * (1 + shape * (i > 7))
            idx = max(0.0, (price - high) / price)
            rows.append({"product": key, "week": w, "price": price, "low": low,
                         "mid": base, "high": high, "art_index": idx, "alert_regulator": ""})
    return pd.DataFrame(rows)


def fmt_mln(value: float) -> str:
    return f"{value / 1e6:,.1f} млн".replace(",", " ")


def render_home(index_df: pd.DataFrame, t: dict) -> None:
    st.title(t["title"])
    last_week = index_df["week"].max()
    st.caption(f"{t['week']}: {pd.Timestamp(last_week):%d.%m.%Y}")
    st.write(t["cards_title"])

    cols = st.columns(len(PRODUCTS))
    for col, (key, meta) in zip(cols, PRODUCTS.items()):
        row = index_df[(index_df["product"] == key)].sort_values("week").iloc[-1]
        status = status_of(row["art_index"])
        with col:
            st.markdown(
                f"""
<div style="border-left:8px solid {COLOR[status]};padding:14px 16px;border-radius:12px;
            background:rgba(128,128,128,0.08);margin-bottom:8px">
  <div style="font-size:1.3rem;font-weight:700">{meta['name']}</div>
  <div style="font-size:1.05rem;color:{COLOR[status]};font-weight:600">{verdict_text(status, t)}</div>
  <div style="opacity:0.8;margin-top:6px">{t['per100'].format(x=round(row['art_index'] * 100))}</div>
</div>
""",
                unsafe_allow_html=True,
            )
            if st.button(meta["name"], key=f"open_{key}", use_container_width=True):
                st.session_state["product"] = key
                st.rerun()


def render_product(index_df: pd.DataFrame, product: str, t: dict) -> None:
    meta = PRODUCTS[product]
    data = index_df[index_df["product"] == product].sort_values("week").set_index("week")
    last = data.iloc[-1]
    status = status_of(last["art_index"])
    share = last["art_index"]

    if st.button(t["back"]):
        st.session_state.pop("product", None)
        st.rerun()

    st.header(f"{meta['name']}: {verdict_text(status, t)}")
    st.markdown(
        f"<span style='font-size:1.1rem'>{t['now']}: <b>{fmt_mln(last['price'])} сум/т</b>"
        f" · {t['norm_upto']} <b>{fmt_mln(last['high'])}</b></span>",
        unsafe_allow_html=True,
    )

    # Полоска «из чего цена»: нормальная часть и лишняя.
    normal_pct = round((1 - share) * 100)
    st.markdown(f"**{t['split']}**")
    st.markdown(
        f"""
<div style="display:flex;height:34px;border-radius:8px;overflow:hidden;font-weight:600;color:white">
  <div style="width:{normal_pct}%;background:#2e9e5b;display:flex;align-items:center;justify-content:center">
    {normal_pct} — {t['normal']}</div>
  <div style="width:{100 - normal_pct}%;background:#d64545;display:flex;align-items:center;justify-content:center">
    {100 - normal_pct} — {t['excess']}</div>
</div>
""",
        unsafe_allow_html=True,
    )

    # Простой график: цена и нормальная полоса.
    st.subheader(t["chart"])
    chart_df = pd.DataFrame({t["price_line"]: data["price"], t["band"]: data["high"]})
    st.line_chart(chart_df)

    # Объяснение от ИИ, если уже есть карточка за эту неделю.
    st.subheader(t["why"])
    cards = sorted(CARDS_DIR.glob(f"{product}_*.json"), reverse=True)
    if cards:
        card = json.loads(cards[0].read_text(encoding="utf-8"))
        st.write(card.get("explanation", t["why_fallback"]))
    else:
        st.info(t["why_fallback"])

    # TODO: строка «семья переплатила X» нужна расход семьи (появится после опроса покупателей).
    st.caption(t["overpay_hint"])

    c1, c2 = st.columns(2)
    c1.link_button(t["subscribe"], "https://t.me/", use_container_width=True)  # TODO: ссылка на бота
    complaint = t["complain_text"].format(
        product=meta["name"],
        week=pd.Timestamp(last.name).strftime("%d.%m.%Y"),
        price=f"{last['price']:,.0f}".replace(",", " "),
        norm=f"{last['high']:,.0f}".replace(",", " "),
    )
    with c2:
        with st.popover(t["complain"], use_container_width=True):
            st.write(complaint)
            st.caption("Отправьте этот текст в Комитет сами.")


def main() -> None:
    st.set_page_config(page_title="Fair Bazar", page_icon="🟢", layout="centered")

    lang = st.sidebar.radio("Язык / Til", options=["ru", "uz"],
                            format_func=lambda x: {"ru": "Русский", "uz": "Ўзбекча"}[x])
    t = T[lang]

    index_df, is_demo = load_index()
    if is_demo:
        st.warning(t["demo"])

    if "product" in st.session_state and st.session_state["product"] in PRODUCTS:
        render_product(index_df, st.session_state["product"], t)
    else:
        render_home(index_df, t)


main()
