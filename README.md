# Fair Bazar — ИИ-индекс искусственной цены

## 1. Проблема простыми словами

Газ, бензин и мука в Узбекистане продаются оптом через товарную биржу УзРТСБ (uzex.uz).
Продавцы выставляют лоты со стартовой ценой, покупатели (АЗС, газовые дистрибьюторы, пекарни)
торгуются. Биржевая цена потом доходит до заправки, баллона и хлеба.

Иногда цена растёт **не из-за рынка**. Пропан, зима 2025–2026: импортёры подняли стартовые цены
и выставляли меньше газа. Цена за месяц выросла примерно на 28%. Потолок цены ввели только 12 января,
решение Комитета вышло 30 марта; штрафы и необоснованный доход — 63 млрд сумов.
Проверено на реальных данных uzex.uz: 28.11.2025 — 7,2 млн сум/т, 09.01.2026 — 9,04 млн,
после потолка 16.01.2026 — 7,67 млн.

**Суть проблемы:** никто не умеет быстро отличить честный рост (подорожала нефть, упал сум,
сосед запретил экспорт, зима) от искусственного. Регулятор узнаёт через месяцы, когда все уже переплатили.

## 2. Идея решения

Мы считаем, **какой цена должна быть**, если её объяснять только внешними причинами:
мировой ценой, курсом, доставкой, налогами и сезоном. Это «справедливый коридор».
Всё, что выше коридора, — **необъяснённая часть цены**: индекс недели.

```
цена на бирже  ───────────────●  10,0 млн
верх коридора  ──────────●        8,2 млн   ← выше этого рынок не объясняет
справедливая   ──────●            7,8 млн
низ коридора   ───●               7,5 млн
                       индекс = (10,0 − 8,2) / 10,0 = 18%
```

Индекс не доказывает сговор. Он показывает, какую часть цены нечем объяснить.
Дальше LLM проверяет новости, нет ли честной причины, и собирает карточку для человека.

## 3. Как это работает (архитектура)

```
              ДАННЫЕ (src/pipelines)                       МОДЕЛИ (src/models)              ВЫХОД
 ┌─────────────────────────────────────────┐
 │ 1. collect_uzex  uzex.uz -> data/raw    │  сырые снимки, ничего не теряем
 │ 2. parse_uzex    data/raw -> таблицы    │──┐
 │ 3. external      курс ЦБ, мировые цены  │  │
 │ 4. build_features паритет + признаки    │──┤
 └─────────────────────────────────────────┘  │
                                              ▼
                     ┌──────────────────────────────────┐
                     │ B. fair_price  коридор + индекс  │──┐
                     │ C. anomalies   странное поведение│──┤
                     │ D. forecast    риск скачка       │──┤
                     └──────────────────────────────────┘  ▼
                                               alerts (правило, код)
                                                       │ тревога
                                                       ▼
                                     E. LLM (src/llm/explainer.py)
                                     ищет честные причины в новостях
                                     код проверяет ссылки и даты
                                                       │
                                                       ▼
                              API (src/api) · дашборд (src/dashboard) · Telegram
```

| Шаг | Что делает | Файл | Чем проверяем |
|---|---|---|---|
| A | Сбор снимков и разбор названий лотов (regex, затем LLM) | `src/pipelines/*`, `src/llm/lot_parser.py` | точность на `data/golden/lots_labeled.csv` |
| B | Справедливая цена: паритет x поправка LightGBM, коридор квантилями + калибровка | `src/models/fair_price.py` | покрытие коридора, ложные тревоги, опережение потолка |
| C | Аномалии без учителя: Isolation Forest + «эффективное предложение» | `src/models/anomalies.py` | синтетические вставки, сравнение с z-score |
| C+ | Проверки продавцов: доля рынка (мелкий в одиночку — норма, крупный — флаг), синхронный рост, обязанность продавать (`data/external/obligated_sellers.csv`) | `src/models/sellers.py` | `tests/test_sellers.py` |
| D | Прогноз: вероятность выхода за коридор на следующей неделе | `src/models/forecast.py` | Brier score против наивного прогноза |
| E | LLM-агент: 3 инструмента только для чтения, вердикт считает код | `src/llm/explainer.py`, `src/llm/checks.py` | эпизоды из `data/golden/episodes.csv` |

Три правила, на которых всё держится:
1. **Справедливая цена не видит прошлых цен биржи.** Иначе коридор подстроится под манипуляцию.
2. **Учимся только на «чистых» неделях.** Периоды манипуляций и потолков исключены (`config.PRODUCTS`).
3. **LLM предлагает, код решает.** Ссылка, которой не было в поиске, и причина после скачка отбрасываются.

Подробнее:
- [docs/how-it-works.md](docs/how-it-works.md) — где мы стоим, один продавец против многих, шаги 2–4 на примере, ИИ-цепочка, спрос;
- [docs/models-and-competition.md](docs/models-and-competition.md) — каждая модель, конкуренты, почему мы.

## 4. Структура проекта

```
fair-bazar/
├── src/
│   ├── config.py            всё, что меняется руками: пути, товары, пороги, адреса
│   ├── pipelines/           ДАННЫЕ: сбор -> разбор -> признаки
│   ├── models/              МОДЕЛИ: fair_price, anomalies, forecast, alerts
│   ├── llm/                 LLM: разбор лотов, поиск новостей, агент, проверки
│   ├── evaluation/          метрики, бэктест, синтетика, отчёты
│   ├── api/                 REST API (FastAPI)
│   └── dashboard/           демо для питча (Streamlit)
├── scripts/                 точки запуска: run_daily, run_weekly, run_evaluate, make_sample_data
├── experiments/             ноутбуки 01–05: только эксперименты, логика — в src/
├── reports/                 SUMMARY.md + metrics/*.json + figures/
├── data/                    raw / processed / external / golden (в git только golden)
└── tests/                   pytest
```

## 5. Быстрый старт

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python -m scripts.make_sample_data      # синтетические данные (выдуманы!)
python -m scripts.run_weekly            # индекс, аномалии, прогноз, тревоги
python -m scripts.run_evaluate          # метрики -> reports/SUMMARY.md
pytest                                  # тесты
uvicorn src.api.main:app --reload       # API: http://127.0.0.1:8000/docs
streamlit run src/dashboard/app.py      # демо
```

Реальные цены uzex.uz: `python -m scripts.run_daily --quotes` (пишет таблицу `weekly_quotes`).
LLM: `export ANTHROPIC_API_KEY=...`, затем `python -m scripts.run_weekly --explain` (платно).

Cron (3 раза в день):
```
0 9,13,17 * * * cd /путь/fair-bazar && .venv/bin/python -m scripts.run_daily >> logs/daily.log 2>&1
```

## 6. Данные: что реально есть (проверено 02.12.2026)

| Источник | Что там | Статус |
|---|---|---|
| `uzex.uz/Quote/GetDynamics/<hash>` | недельная цена товара, JSON | ✅ пропан: 674 недели, 2014-01 … 2026-11 |
| `uzex.uz/Quote/QuotesDynamics?Search=...` | поиск hash товара | ✅ работает с параметрами |
| `uzex.uz/Trade/ContractsSumNew` | котировальный лист: продавец в названии, базисная цена, склад | ✅ HTML, до 1000 строк |
| `uzex.uz/Trade/List` | сделки: дата, сумма, товар, количество | ✅ HTML |
| `uzex.uz/Trade/Bargain` | сделки с ИНН продавца и покупателя | ✅ HTML [ПРОВЕРИТЬ смысл колонок] |
| `uzex.uz/Quote/GetQuotesDayly` | цены за 10 торговых дней, есть «Суюлтирилган газ» | ✅ JSON |
| `uzex.uz/Trade/Offer*` (заявки) | заявки продавцов | ⛔ **запрещено в robots.txt** — не собираем без разрешения биржи |
| `cbu.uz/ru/arkhiv-kursov-valyut/json/USD/<дата>/` | курс ЦБ | ✅ JSON |
| Wayback Machine | архивные снимки `Trade/List` (24), `QuotesDynamics` (16) | ✅ мало, для истории не хватит |
| мировые цены газа и пшеницы, пошлины | | ❌ ещё не собраны |

TODO по данным:
- для АИ-92 и муки выбранные ряды обрываются в 2025 году — добавить хэши новых марок в `config.QUOTE_HASHES`;
- дописать `parse_sheet_file` и `parse_deals_file`;
- собрать мировые цены и курсы в `data/external`.

## 7. Контракт данных

| Таблица | Колонки |
|---|---|
| `processed/weekly_prices` | week, product, price, offered_t, sold_t, buyers |
| `processed/weekly` | weekly_prices + курсы + world_price_usd, transport_usd, export_ban, parity, признаки |
| `processed/lots` | date, product, seller, warehouse, volume_t, start_price, lot_name |
| `processed/deals` | date, product, price, volume_t |
| `processed/index_table` | week, product, price, parity, low, mid, high, art_index, anomaly_pctl, prob_exit, alert_regulator, alert_public |
| `external/fx.csv` | week, usd_uzs, rub_uzs, kzt_uzs |
| `external/world_prices.csv` | week, product, world_price_usd, transport_usd |
| `external/events.csv` | week, product, export_ban |
| `external/news.csv` | date, url, title, text |

## 8. Правила кода

- Логика — только в `src/`. Ноутбуки и скрипты импортируют функции, не копируют их.
- Одна функция — одно действие. Классы — только схемы данных (pydantic).
- Пороги и даты — в `config.py`, не в коде.
- У каждой модели есть бейзлайн, а метрики сохраняются через `save_metrics` в `reports/`.
