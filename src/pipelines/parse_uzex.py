"""Пайплайн 2. Разбор сырых снимков uzex.uz -> таблицы. Без LLM: только pandas и правила.

    quotes/*.json  -> weekly_quotes  (week, product, price)           — история с 2014 года
    deals/*.html   -> deals          (date, product, price, volume_t, contract_id, name)
    sheet/*.html   -> sheet          (snapshot, contract_id, product, seller, name, lot, unit,
                                      base_price, warehouse)          — котировальный лист
Каждый снимок показывает только «сегодня», поэтому история копится из снимков (без дублей).
"""
import io
import json
from pathlib import Path

import pandas as pd

from src.config import HISTORY_DIR, PRODUCTS, RAW_DIR
from src.pipelines.collect_uzex import notify
from src.pipelines.lot_names import detect_product, extract_seller
from src.pipelines.storage import save_table

TONS_PER_UNIT = {"тонна": 1.0, "килограмм": 0.001}


def snapshot_time(path: Path) -> pd.Timestamp:
    """Имя файла снимка: 2026-12-02_1304.html."""
    return pd.to_datetime(path.stem, format="%Y-%m-%d_%H%M")


def parse_quotes_file(path: Path) -> pd.DataFrame:
    """JSON uzex.uz/Quote/GetDynamics/<hash> -> week, product, price. Имя файла: <product>_<дата>_<n>.json."""
    product = path.stem.split("_")[0]
    data = json.loads(path.read_text(encoding="utf-8"))
    df = pd.DataFrame(data["model"], columns=["ms", "price"])
    df["week"] = pd.to_datetime(df["ms"], unit="ms").dt.to_period("W-SUN").dt.start_time
    df["product"] = product
    return df[["week", "product", "price"]]


def parse_deals_file(path: Path) -> pd.DataFrame:
    """Реестр сделок (/Trade/List). Цена в таблице — сумма сделки, переводим в сумы за тонну."""
    table = pd.read_html(io.StringIO(path.read_text(encoding="utf-8")))[0]
    table.columns = ["date", "deal_no", "total_uzs", "contract_id", "name", "quantity", "unit", "deal_type", "status"]
    table["product"] = table["name"].map(detect_product)
    table = table[table["product"].isin(PRODUCTS)].copy()
    table["date"] = pd.to_datetime(table["date"], format="%d/%m/%Y %H:%M:%S")
    table["volume_t"] = table["quantity"] * table["unit"].map(TONS_PER_UNIT)
    table["price"] = table["total_uzs"] / table["volume_t"]
    return table[["date", "product", "price", "volume_t", "total_uzs", "contract_id", "name", "deal_type"]]


def parse_sheet_file(path: Path) -> pd.DataFrame:
    """Котировальный лист (/Trade/ContractsSumNew). Продавец — по правилам из названия.

    [ПРОВЕРИТЬ] смысл колонок «Lot» и «Bazis narxi»: за лот или за тонну.
    """
    html = io.StringIO(path.read_text(encoding="utf-8"))
    table = pd.read_html(html, decimal=",", thousands=" ")[0]
    table.columns = ["contract_id", "name", "lot", "unit", "base_price", "warehouse"]
    table["product"] = table["name"].map(detect_product)
    table = table[table["product"].isin(PRODUCTS)].copy()
    table["seller"] = table["name"].map(extract_seller)
    table["snapshot"] = snapshot_time(path)
    return table[["snapshot", "contract_id", "product", "seller", "name", "lot", "unit", "base_price", "warehouse"]]


def sheet_to_lots(sheet: pd.DataFrame) -> pd.DataFrame:
    """Котировальный лист -> лоты продавцов для проверок (доля рынка, старт против сделок).

    [ГИПОТЕЗА, проверено на нескольких строках] «Lot» — тонн в контракте, «Bazis narxi» — цена за весь
    контракт: Шуртанский ГХК 220 676 800 / 33 т = 6,69 млн/т. Берём только строки в тоннах.
    """
    lots = sheet[sheet["unit"] == "тонна"].copy()
    lots["date"] = lots["snapshot"].dt.normalize()
    lots["volume_t"] = lots["lot"].astype(float)
    lots["start_price"] = lots["base_price"] / lots["volume_t"]
    lots = lots.drop_duplicates(["date", "contract_id"])
    return lots[["date", "product", "seller", "warehouse", "volume_t", "start_price", "name"]].rename(columns={"name": "lot_name"})


PREFERENTIAL_SHARE = 0.5  # старт ниже 50% медианы сделок дня — льготная продажа (например, газ для населения)


def split_preferential(lots: pd.DataFrame, deals: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Делит лоты на рыночные и льготные. Льготные (Узбекнефтегаз ~2,1 млн/т при рынке ~11,6 млн/т)
    искажают долю рынка и сравнение со сделками, поэтому проверки продавцов идут только по рыночным."""
    deals = deals.copy()
    deals["date"] = deals["date"].dt.normalize()
    median = deals.groupby(["date", "product"], as_index=False)["price"].median().rename(columns={"price": "deal_median"})
    lots = lots.merge(median, on=["date", "product"], how="left")
    preferential = lots["start_price"] < PREFERENTIAL_SHARE * lots["deal_median"]
    return lots[~preferential].drop(columns="deal_median"), lots[preferential].drop(columns="deal_median")


def _parse_all(folder: str, parser, pattern: str = "*.html") -> pd.DataFrame | None:
    files = sorted((RAW_DIR / folder).glob(pattern))
    if not files:
        return None
    return pd.concat([parser(path) for path in files], ignore_index=True)


def append_history(name: str, current: pd.DataFrame | None, keys: list[str], sort_by: list[str]) -> pd.DataFrame | None:
    """Дописывает таблицу в data/history/<name>.csv (в git): склеивает, убирает дубли по keys, сортирует.

    Возвращает полную историю — её же сохраняем в таблицу, так что чистая машина или облачный
    раннер без старых сырых снимков всё равно получает всю накопленную историю.
    """
    path = HISTORY_DIR / f"{name}.csv"
    parts = [current] if current is not None else []
    if path.exists():
        date_cols = [c for c in ("date", "snapshot") if c in pd.read_csv(path, nrows=0).columns]
        parts.insert(0, pd.read_csv(path, parse_dates=date_cols))
    if not parts:
        return None
    full = pd.concat(parts, ignore_index=True).drop_duplicates(keys, keep="last").sort_values(sort_by, ignore_index=True)
    HISTORY_DIR.mkdir(parents=True, exist_ok=True)
    full.to_csv(path, index=False)
    return full


def run() -> None:
    """Разбирает все снимки заново, дописывает историю (data/history/*.csv) и перезаписывает таблицы."""
    quotes = _parse_all("quotes", parse_quotes_file, "*.json")
    if quotes is not None:
        quotes = quotes.sort_values("week").drop_duplicates(["week", "product"], keep="last")
        save_table(quotes, "weekly_quotes")
        print(f"[parse] недельные цены: {len(quotes)} строк, товары {sorted(quotes['product'].unique())}")

    deals = _parse_all("deals", parse_deals_file)
    deals = append_history("deals", deals, ["date", "contract_id", "total_uzs", "volume_t"], ["date", "contract_id"])
    if deals is not None:
        save_table(deals, "deals")
        print(f"[parse] сделки по нашим товарам: {len(deals)}")

    sheet = _parse_all("sheet", parse_sheet_file)
    sheet = append_history("sheet", sheet, ["snapshot", "contract_id"], ["snapshot", "contract_id"])
    if sheet is not None:
        save_table(sheet, "sheet")
        lots = sheet_to_lots(sheet)
        if deals is not None:
            lots, preferential = split_preferential(lots, deals)
            save_table(preferential, "lots_preferential")
            print(f"[parse] льготных лотов отделено: {len(preferential)}")
        save_table(lots, "lots")
        print(f"[parse] котировальный лист по нашим товарам: {len(sheet)} строк")
        last = sheet[sheet["snapshot"] == sheet["snapshot"].max()]
        if last.empty:
            notify("Fair Bazar: в последнем котировальном листе нет наших товаров — проверьте сайт и парсер")
