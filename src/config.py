"""Настройки проекта: пути, товары, пороги. Всё, что меняется руками, — здесь."""
from pathlib import Path

# ---------- Пути ----------
ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
RAW_DIR = DATA_DIR / "raw"              # сырые снимки uzex.uz — НИКОГДА не удалять
PROCESSED_DIR = DATA_DIR / "processed"  # разобранные таблицы (parquet)
EXTERNAL_DIR = DATA_DIR / "external"    # скачанные курсы и мировые цены (пересоздаются, не в git)
MANUAL_DIR = DATA_DIR / "manual"        # то, что ведём руками: события, новости, обязанные продавцы (в git)
GOLDEN_DIR = DATA_DIR / "golden"        # ручная разметка для проверки моделей
CARDS_DIR = PROCESSED_DIR / "cards"     # карточки LLM-объяснений (json)
REPORTS_DIR = ROOT / "reports"
METRICS_DIR = REPORTS_DIR / "metrics"
FIGURES_DIR = REPORTS_DIR / "figures"

# ---------- Товары ----------
# excluded — периоды манипуляций и потолков цены. Их НЕЛЬЗЯ брать в обучение
#            справедливой цены, иначе модель выучит манипуляцию как норму.
# duty     — импортная пошлина. TODO [ПРОВЕРИТЬ] ставки на lex.uz.
PRODUCTS = {
    "propane": {"name": "Пропан", "duty": 0.0, "excluded": [
        ("2024-09-01", "2024-12-31"),  # рост >10 млн/т, Комитет ввёл предел роста 20% (11.2024) [ФАКТ]
        ("2025-11-01", "2026-09-20"),  # манипуляция, затем потолок и предел роста; сняты 17.09.2026 [ФАКТ]
    ]},
    "ai92": {"name": "АИ-92", "duty": 0.0, "excluded": []},
    "flour": {"name": "Мука", "duty": 0.0, "excluded": [("2026-03-01", "2026-05-31")]},
}
VAT_RATE = 0.12  # TODO [ПРОВЕРИТЬ] ставку НДС

# ---------- uzex.uz ----------
# Проверено 02.12.2026. ВАЖНО: robots.txt запрещает роботам /Trade/Offer* (страницы заявок).
# Их НЕ собираем автоматически — только с письменного разрешения биржи.
UZEX_PAGES = {
    "sheet": "https://uzex.uz/Trade/ContractsSumNew?Length=1000",  # котировальный лист: продавец в названии, базисная цена, склад
    "deals": "https://uzex.uz/Trade/List?Length=1000",             # сделки: дата, сумма, товар, количество
    "bargains": "https://uzex.uz/Trade/Bargain?Length=1000",       # сделки: ИНН продавца и покупателя [ПРОВЕРИТЬ смысл]
    "daily": "https://uzex.uz/Quote/GetQuotesDayly",               # JSON: цены за последние 10 торговых дней
}
# История недельных цен: https://uzex.uz/Quote/GetDynamics/<hash> -> {"name", "model": [[ms, цена], ...]}
# hash ищется на https://uzex.uz/Quote/QuotesDynamics?Length=100&Search=<товар>
QUOTE_HASHES = {
    "propane": ["2FD058E1AB04E531410A064AC310382A"],  # «Сжиженный газ»: 2014-01 .. 2026-11, 674 недели
    "ai92": ["429F8D891ACB55136DFC3AB2DA918AF8"],     # «Автобензин А-92»: 2020-01 .. 2026-11, 331 неделя
    "flour": ["98A2DA5A4870354DD9ED89D2F81D0DE8"],    # «Мука пшеничная витаминизированная 1 сорт»: 2014-01 .. 2025-08
}                                                     # [ПРОВЕРИТЬ] почему все ряды муки на бирже обрываются в 08.2025

# ---------- Мировые цены (бесплатные источники, проверено 02.12.2026) ----------
# Это ЗАМЕНИТЕЛИ региональных цен (платный Argus daf Bekabad точнее). usd_per_ton — перевод в $/т.
WORLD_SOURCES = {
    # EIA: пропан Mont Belvieu, $/галлон. 1 т пропана ≈ 521 галлон
    "propane": {"source": "eia", "series": "EER_EPLLPA_PF4_Y44MB_DPG", "usd_per_ton": 521.0},
    # EIA: бензин NY Harbor, $/галлон. 1 т бензина ≈ 355 галлонов
    "ai92": {"source": "eia", "series": "EER_EPMRU_PF4_Y35NY_DPG", "usd_per_ton": 354.6},
    # FAO GIEWS: пшеница Казахстана, DAP станция Сарыагаш (граница с Узбекистаном), $/т, по месяцам.
    # Зеркало на GitHub (стороннее, обновлялось до 01.2026). ~1,33 т пшеницы на 1 т муки
    "flour": {"source": "fao", "series": "Wheat (milling, d.a.p. Saryagash station)", "usd_per_ton": 1.33},
}
TRANSPORT_USD = {"propane": 80, "ai92": 60, "flour": 40}  # доставка до Узбекистана, $/т [ОЦЕНКА]
FX_START = "2017-12-04"  # курсы ЦБ собираем с этой недели
USER_AGENT = "fair-bazar-collector/0.1"

# ---------- Модели ----------
TRAIN_START = "2018-01-01"   # после либерализации курса в сентябре 2017 года
COVERAGE = 0.90              # какую долю чистых недель должен покрывать коридор
CALIBRATION_WEEKS = 52       # последние чистые недели, на которых калибруем коридор
TRAIN_YEARS = 3              # учим только на последних N годах: рынок менялся (субсидии, правила, импорт)

# Пороги тревоги. Для публичного канала строже, чем для регулятора. [ОЦЕНКА]
ALERT_THRESHOLDS = {
    "regulator": {"index": 0.05, "anomaly_pctl": 0.95, "prob_exit": 0.5},
    "public": {"index": 0.10, "anomaly_pctl": 0.99, "prob_exit": 0.7},
}

# Проверки продавцов (src/models/sellers.py)
DOMINANT_SHARE = 0.35    # доля рынка, с которой продавец считается крупным. TODO [ПРОВЕРИТЬ] закон «О конкуренции»
START_GAP_FLAG = 0.15    # старт выше медианы сделок на 15%+ — «поднял цену»
SYNC_FLAG = 0.5          # половина продавцов подняла цену в один день — «синхронно»
SHARE_DAYS = 28          # за сколько дней считаем долю рынка
OBLIGATION_DAYS = 7      # за сколько дней проверяем обязанность выставлять товар

# ---------- LLM ----------
LLM_MODEL = "claude-opus-5-5"
PROMPT_VERSION = "v1"  # меняйте при каждой правке промптов — попадает в карточки
