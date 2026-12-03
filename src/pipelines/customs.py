"""Пайплайн 4. Проверка по таможне: сколько реально стоило ввезти тонну товара.

Источник — UN Comtrade (статистика ООН по таможенным декларациям), публичный preview API без ключа:
    https://comtradeapi.un.org/public/v1/preview/C/M/HS?reporterCode=860&period=YYYYMM&cmdCode=...&flowCode=M&partnerCode=0
Ограничения preview: один период за запрос, не чаще ~1 запроса в 4 с. Данные по Узбекистану выходят
с задержкой около 2 месяцев. Только агрегаты — никаких данных о декларантах.

    data/external/comtrade_imports.csv  month, product, hs, t, usd   — ввоз за месяц (usd — стоимость на границе, CIF)
    frontend/src/data/customs.json      что показывает блок «Проверка по таможне» на сайте

Стоимость ввоза «под ключ» = CIF $/т × (1 + пошлина) × (1 + НДС) × курс ЦБ.
Это цена на границе: без доставки по стране, хранения и наценки. Поэтому биржа может быть выше на
обычную логистику — это не нарушение. Сравнивать можно только товары, которые страна в основном ввозит,
и где код ТН ВЭД совпадает с товаром на бирже.
"""
import json
import time
from datetime import date

import pandas as pd
import requests

from src.config import EXTERNAL_DIR, PRODUCTS, ROOT, USER_AGENT, VAT_RATE
from src.pipelines.storage import load_table

COMTRADE_URL = ("https://comtradeapi.un.org/public/v1/preview/C/M/HS"
                "?reporterCode=860&period={period}&cmdCode={codes}&flowCode=M&partnerCode=0")
# Товары, для которых сравнение честное: основной поток — ввоз, код совпадает с товаром биржи.
# Не сравниваем: удобрения и медь (страна вывозит), АИ-92 (нужен акциз), мазут (код общий с дизелем).
CUSTOMS_CODES = {"wheat": "1001", "sugar": "1701", "flour": "110100"}
IMPORTS_PATH = EXTERNAL_DIR / "comtrade_imports.csv"
OUTPUT_PATH = ROOT / "frontend" / "src" / "data" / "customs.json"
MONTHS_SHOWN = 12


def fetch_month(period: str) -> list[dict]:
    """Ввоз всех товаров из CUSTOMS_CODES за месяц YYYYMM. Пустой список — месяц ещё не опубликован."""
    url = COMTRADE_URL.format(period=period, codes=",".join(CUSTOMS_CODES.values()))
    for _ in range(5):
        response = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=60)
        if response.status_code == 429:  # слишком часто: ждём и повторяем
            time.sleep(5)
            continue
        response.raise_for_status()
        body = response.json()
        if body.get("error"):
            raise RuntimeError(f"Comtrade {period}: {body['error']}")
        by_code = {code: product for product, code in CUSTOMS_CODES.items()}
        return [
            {"month": period, "product": by_code[row["cmdCode"]], "hs": row["cmdCode"],
             "t": (row["netWgt"] or row["qty"] or 0) / 1000, "usd": row["primaryValue"]}
            for row in body.get("data", []) if row["cmdCode"] in by_code
        ]
    raise RuntimeError(f"Comtrade {period}: лимит запросов")


def update_imports(months_back: int = 6) -> pd.DataFrame:
    """Докачивает месяцы, которых ещё нет в comtrade_imports.csv (последние months_back до текущего)."""
    saved = pd.read_csv(IMPORTS_PATH, dtype={"month": str, "hs": str}) if IMPORTS_PATH.exists() else pd.DataFrame()
    have = set(saved["month"]) if not saved.empty else set()
    today = pd.Period(date.today(), "M")
    rows = []
    for step in range(months_back, 0, -1):
        period = (today - step).strftime("%Y%m")
        if period in have:
            continue
        try:
            fresh = fetch_month(period)
        except Exception as err:  # нет сети или сбой API — остаёмся с тем, что есть
            print(f"[customs] {period}: не скачалось ({type(err).__name__})")
            break
        print(f"[customs] {period}: {len(fresh)} строк" if fresh else f"[customs] {period}: ещё не опубликован")
        rows += fresh
        time.sleep(4)
    if rows:
        saved = pd.concat([saved, pd.DataFrame(rows)]).drop_duplicates(["month", "product"], keep="last")
        saved.sort_values(["month", "product"]).to_csv(IMPORTS_PATH, index=False)
    return saved


def build_json(imports: pd.DataFrame | None = None) -> dict:
    """Месячная таблица: ввоз по таможне «под ключ» рядом с ценой биржи и верхом нормы сайта."""
    if imports is None:
        imports = pd.read_csv(IMPORTS_PATH, dtype={"month": str, "hs": str})
    index = load_table("index_table")
    weekly = load_table("weekly")[["week", "product", "usd_uzs"]]
    index["month"] = index["week"].dt.strftime("%Y%m")
    weekly["month"] = weekly["week"].dt.strftime("%Y%m")
    exchange = index.groupby(["product", "month"])[["price", "high"]].mean()
    fx = weekly.groupby("month")["usd_uzs"].mean()

    result = {"source": "UN Comtrade", "generated_at": date.today().isoformat(), "vat": VAT_RATE, "products": {}}
    for product, code in CUSTOMS_CODES.items():
        rows = imports[(imports["product"] == product) & (imports["t"] > 0)].sort_values("month")
        duty = float(PRODUCTS[product]["duty"])
        months = []
        for row in rows.itertuples():
            if row.month not in fx.index:
                continue
            cif = row.usd / row.t  # $/т на границе
            landed = cif * (1 + duty) * (1 + VAT_RATE) * fx[row.month]
            price = exchange.loc[(product, row.month)] if (product, row.month) in exchange.index else None
            months.append({
                "month": f"{row.month[:4]}-{row.month[4:]}",
                "import_t": round(row.t),
                "cif_usd_t": round(cif, 1),
                "landed": round(landed),
                "price": None if price is None or pd.isna(price["price"]) else round(float(price["price"])),
                "high": None if price is None or pd.isna(price["high"]) else round(float(price["high"])),
            })
        result["products"][product] = {"hs": code, "duty": duty, "months": months[-MONTHS_SHOWN:]}
    OUTPUT_PATH.write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
    return result
