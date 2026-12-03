"""Пайплайн 3. Внешние данные — без LLM, только официальные открытые источники.

Скачивается (data/external, не в git):
    fx.csv            week, usd_uzs, rub_uzs, kzt_uzs          — ЦБ Узбекистана, раз в неделю
    world_prices.csv  week, product, world_price_usd, transport_usd — EIA и Всемирный банк
Ведётся руками (data/manual, в git):
    events.csv        product, start, end, event              — запреты экспорта и т. п.
    news.csv          date, url, title, text                  — новости для агента
"""
import functools
import io
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date

import pandas as pd
import requests

from src.config import EXTERNAL_DIR, FX_START, MANUAL_DIR, TRANSPORT_USD, USER_AGENT, WORLD_SOURCES

HEADERS = {"User-Agent": USER_AGENT}
CBU_ALL_URL = "https://cbu.uz/ru/arkhiv-kursov-valyut/json/all/{day}/"
EIA_URL = "https://www.eia.gov/dnav/pet/hist_xls/{series}d.xls"
WORLD_BANK_PAGE = "https://www.worldbank.org/en/research/commodity-markets"
FAO_MIRROR_URL = "https://raw.githubusercontent.com/tezamo/FPMA/main/all_commodity/international_commodity.csv"


def to_week(dates: pd.Series) -> pd.Series:
    """Дата -> понедельник её недели (так же, как в недельных котировках биржи)."""
    return pd.to_datetime(dates).dt.to_period("W-SUN").dt.start_time


# ---------- Курсы ЦБ ----------
def fetch_fx_day(day: str) -> dict:
    """Курсы USD, RUB, KZT к суму на дату. Один запрос возвращает все валюты."""
    response = requests.get(CBU_ALL_URL.format(day=day), headers=HEADERS, timeout=30)
    response.raise_for_status()
    rates = {item["Ccy"]: float(item["Rate"]) / float(item["Nominal"]) for item in response.json()}
    return {"usd_uzs": rates["USD"], "rub_uzs": rates["RUB"], "kzt_uzs": rates["KZT"]}


def _fetch_fx_week(week: pd.Timestamp) -> dict | None:
    try:
        return {"week": week, **fetch_fx_day(week.strftime("%Y-%m-%d"))}
    except (requests.RequestException, KeyError, ValueError) as error:
        print(f"[fx] {week:%Y-%m-%d}: {error}")
        return None


def update_fx(workers: int = 6) -> pd.DataFrame:
    """Докачивает недостающие недели в data/external/fx.csv.

    Запросы идут параллельно (workers штук), прогресс сохраняется каждые 60 недель —
    если прервать, следующий запуск докачает только недостающее.
    """
    path = EXTERNAL_DIR / "fx.csv"
    EXTERNAL_DIR.mkdir(parents=True, exist_ok=True)
    fx = pd.read_csv(path, parse_dates=["week"]) if path.exists() else pd.DataFrame(columns=["week"])
    weeks = pd.date_range(FX_START, pd.Timestamp(date.today()), freq="W-MON")
    missing = [week for week in weeks if week not in set(fx["week"])]

    for start in range(0, len(missing), 60):
        batch = missing[start:start + 60]
        with ThreadPoolExecutor(max_workers=workers) as pool:
            rows = [row for row in pool.map(_fetch_fx_week, batch) if row is not None]
        fx = pd.concat([fx, pd.DataFrame(rows)], ignore_index=True).sort_values("week")
        fx.to_csv(path, index=False)
        print(f"[fx] {min(start + 60, len(missing))}/{len(missing)} недель")

    print(f"[fx] всего недель: {len(fx)}")
    return fx


# ---------- Мировые цены ----------
def fetch_eia(series: str) -> pd.DataFrame:
    """Дневной ряд EIA ($/галлон) -> среднее за неделю."""
    response = requests.get(EIA_URL.format(series=series), headers=HEADERS, timeout=120)
    response.raise_for_status()
    df = pd.read_excel(io.BytesIO(response.content), sheet_name="Data 1", skiprows=2)
    df.columns = ["date", "value"]
    df = df.dropna()
    df["week"] = to_week(df["date"])
    return df.groupby("week", as_index=False)["value"].mean()


@functools.lru_cache(maxsize=1)
def _worldbank_sheet() -> pd.DataFrame:
    """Таблица «Monthly Prices» Всемирного банка — скачивается один раз за запуск, а не на каждый товар."""
    page = requests.get(WORLD_BANK_PAGE, headers=HEADERS, timeout=60).text
    match = re.search(r'https://thedocs\.worldbank\.org/[^"]+CMO-Historical-Data-Monthly\.xlsx', page)
    if match is None:
        raise RuntimeError("Не нашёл ссылку на CMO-Historical-Data-Monthly.xlsx")
    response = requests.get(match.group(0), headers=HEADERS, timeout=120)
    response.raise_for_status()
    return pd.read_excel(io.BytesIO(response.content), sheet_name="Monthly Prices", skiprows=4)


def fetch_worldbank(column: str) -> pd.DataFrame:
    """Месячный ряд Всемирного банка -> каждая неделя получает цену своего месяца."""
    df = _worldbank_sheet().copy()
    df = df.rename(columns={df.columns[0]: "month_code"})
    df = df[df["month_code"].astype(str).str.match(r"^\d{4}M\d{2}$")]
    df["month"] = pd.to_datetime(df["month_code"].str.replace("M", "-") + "-01")
    df["value"] = pd.to_numeric(df[column], errors="coerce")

    weeks = pd.DataFrame({"week": pd.date_range(df["month"].min(), df["month"].max() + pd.offsets.MonthEnd(1), freq="W-MON")})
    weeks["month"] = weeks["week"].dt.to_period("M").dt.start_time
    return weeks.merge(df[["month", "value"]], on="month")[["week", "value"]]


def monthly_to_weekly(df: pd.DataFrame) -> pd.DataFrame:
    """month, value -> week, value: каждая неделя получает цену своего месяца."""
    weeks = pd.DataFrame({"week": pd.date_range(df["month"].min(), df["month"].max() + pd.offsets.MonthEnd(1), freq="W-MON")})
    weeks["month"] = weeks["week"].dt.to_period("M").dt.start_time
    return weeks.merge(df[["month", "value"]], on="month")[["week", "value"]]


def fetch_fao(series: str) -> pd.DataFrame:
    """Экспортные цены FAO GIEWS (зеркало на GitHub) -> неделя. series — название ряда, например казахская пшеница."""
    df = pd.read_csv(io.BytesIO(requests.get(FAO_MIRROR_URL, headers=HEADERS, timeout=120).content))
    df = df[df["commodity_name"] == series].copy()
    df["month"] = pd.to_datetime(df["date"]).dt.to_period("M").dt.start_time
    df["value"] = pd.to_numeric(df["price_usd"], errors="coerce")
    return monthly_to_weekly(df.groupby("month", as_index=False)["value"].mean())


def update_world() -> pd.DataFrame:
    parts = []
    path = EXTERNAL_DIR / "world_prices.csv"
    saved = pd.read_csv(path, parse_dates=["week"]) if path.exists() else None
    for product, source in WORLD_SOURCES.items():
        try:
            if source["source"] == "eia":
                df = fetch_eia(source["series"])
            elif source["source"] == "fao":
                df = fetch_fao(source["series"])
            else:
                df = fetch_worldbank(source["column"])
        except Exception as err:  # источник недоступен — берём сохранённые недели, а не роняем весь пайплайн
            old = saved[saved["product"] == product] if saved is not None else None
            if old is None or old.empty:
                raise
            print(f"[world] {product}: источник недоступен ({type(err).__name__}), оставлены сохранённые {len(old)} недель")
            parts.append(old[["week", "product", "world_price_usd", "transport_usd"]])
            continue
        df["product"] = product
        df["world_price_usd"] = df["value"] * source["usd_per_ton"]
        df["transport_usd"] = TRANSPORT_USD[product]
        parts.append(df[["week", "product", "world_price_usd", "transport_usd"]])
        print(f"[world] {product}: {len(df)} недель, до {df['week'].max():%Y-%m-%d}")
    world = pd.concat(parts, ignore_index=True)
    EXTERNAL_DIR.mkdir(parents=True, exist_ok=True)
    world.to_csv(EXTERNAL_DIR / "world_prices.csv", index=False)
    return world


def update_all() -> None:
    from src.pipelines import weather

    update_fx()
    update_world()
    weather.update_weather()


def load_external() -> dict[str, pd.DataFrame]:
    fx = pd.read_csv(EXTERNAL_DIR / "fx.csv", parse_dates=["week"])
    world = pd.read_csv(EXTERNAL_DIR / "world_prices.csv", parse_dates=["week"])
    events = pd.read_csv(MANUAL_DIR / "events.csv", parse_dates=["start", "end"])
    return {"fx": fx, "world": world, "events": events}
