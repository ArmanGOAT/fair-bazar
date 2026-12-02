"""Пайплайн 2. Разбор: сырые снимки -> таблицы.

Готово:  parse_quotes_file — история недельных цен (JSON GetDynamics).
TODO:    parse_sheet_file / parse_deals_file — HTML-таблицы котировального листа и сделок.
Формат таблиц — в README, раздел «Контракт данных».
"""
import json
from pathlib import Path

import pandas as pd

from src.config import RAW_DIR
from src.pipelines.storage import save_table

LOTS_COLUMNS = ["date", "product", "seller", "warehouse", "volume_t", "start_price", "lot_name"]
DEALS_COLUMNS = ["date", "product", "price", "volume_t"]


def parse_quotes_file(path: Path) -> pd.DataFrame:
    """JSON с uzex.uz/Quote/GetDynamics/<hash> -> week, product, price.

    Имя файла: <product>_<дата>.json (так сохраняет collect_uzex.fetch_quote_history).
    """
    product = path.stem.split("_")[0]
    data = json.loads(path.read_text(encoding="utf-8"))
    df = pd.DataFrame(data["model"], columns=["ms", "price"])
    df["week"] = pd.to_datetime(df["ms"], unit="ms").dt.to_period("W-SUN").dt.start_time
    df["product"] = product
    return df[["week", "product", "price"]]


def parse_sheet_file(path: Path) -> pd.DataFrame:
    """Котировальный лист (HTML) -> LOTS_COLUMNS.

    Колонки на сайте: № контракта, название (с продавцом), лот, ед. изм., базисная цена, склад.
    Подсказка: pd.read_html(path) -> переименовать колонки -> parse_lot_name() для продавца и товара.
    """
    raise NotImplementedError(f"TODO: разобрать котировальный лист {path.name}")


def parse_deals_file(path: Path) -> pd.DataFrame:
    """Реестр сделок (HTML /Trade/List) -> DEALS_COLUMNS. Цена за тонну = сумма / количество."""
    raise NotImplementedError(f"TODO: разобрать сделки {path.name}")


def run() -> None:
    """Разбирает сырые снимки и перезаписывает таблицы."""
    quote_files = sorted((RAW_DIR / "quotes").glob("*.json"))
    if quote_files:
        weekly = pd.concat([parse_quotes_file(path) for path in quote_files], ignore_index=True)
        weekly = weekly.drop_duplicates(["week", "product"], keep="last")
        save_table(weekly, "weekly_quotes")
        print(f"[parse] недельных цен: {len(weekly)} по товарам {sorted(weekly['product'].unique())}")

    for name, parser, table in [("sheet", parse_sheet_file, "lots"), ("deals", parse_deals_file, "deals")]:
        files = sorted((RAW_DIR / name).glob("*"))
        if not files:
            continue
        try:
            df = pd.concat([parser(path) for path in files], ignore_index=True)
            save_table(df.drop_duplicates(), table)
        except NotImplementedError as error:
            print(f"[parse] {error}")
