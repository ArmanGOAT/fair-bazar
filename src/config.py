"""Настройки проекта: пути, товары, пороги. Всё, что меняется руками, — здесь."""
from pathlib import Path

# ---------- Пути ----------
ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
RAW_DIR = DATA_DIR / "raw"              # сырые снимки uzex.uz — НИКОГДА не удалять
PROCESSED_DIR = DATA_DIR / "processed"  # разобранные таблицы (parquet)
EXTERNAL_DIR = DATA_DIR / "external"    # курсы, мировые цены, события, новости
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
    "propane": {"name": "Пропан", "duty": 0.0, "excluded": [("2025-11-01", "2026-03-31")]},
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
    "propane": ["2FD058E1AB04E531410A064AC310382A"],  # Сжиженный газ: 2014-01 .. 2026-11, 674 недели
    "ai92": ["6B37AFB88AA41822F1BF6E5998A28EA6"],     # TODO: ряд обрывается в 2025-04, добавить хэши К4/К5
    "flour": ["DD19DC4EDCE679F2AC0A7D5C81F468EE"],    # TODO: ряд обрывается в 2025-08, добавить «обогащённую» муку
}
USER_AGENT = "fair-bazar-collector/0.1"

# ---------- Модели ----------
TRAIN_START = "2018-01-01"   # после либерализации курса в сентябре 2017 года
COVERAGE = 0.90              # какую долю чистых недель должен покрывать коридор
CALIBRATION_WEEKS = 52       # последние чистые недели, на которых калибруем коридор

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
