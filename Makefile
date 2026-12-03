# Fair Bazar — все команды проекта. Список: make help
PY ?= .venv/bin/python

.PHONY: help install daily quotes external weekly eval all repro api web snapshot channel test customs

help:  ## показать команды
	@grep -E '^[a-z]+:.*## ' Makefile | sed -E 's/:.*## /\t— /'

install:  ## поставить всё: Python-окружение и пакеты сайта
	python3 -m venv .venv
	$(PY) -m pip install -r requirements.txt
	cd frontend && npm ci

daily:  ## сбор с биржи: котировальный лист, сделки (3 раза в день)
	$(PY) -m scripts.run_daily

quotes:  ## сбор + история недельных цен (раз в неделю)
	$(PY) -m scripts.run_daily --quotes

external:  ## курсы ЦБ, мировые цены, погода, сводки биржи (докачивает новое)
	$(PY) -m scripts.run_external

weekly:  ## признаки -> нормальная цена -> аномалии -> тревоги (без скачивания)
	$(PY) -m scripts.run_weekly --no-download

customs:  ## проверка по таможне: ввоз из UN Comtrade -> frontend/src/data/customs.json
	$(PY) -m scripts.run_customs

eval:  ## проверка моделей против бейзлайнов -> reports/SUMMARY.md
	$(PY) -m scripts.run_evaluate

all: quotes external weekly eval  ## весь цикл по порядку

repro:  ## весь цикл через DVC: пересчитывает только то, что изменилось
	PATH="$(CURDIR)/.venv/bin:$$PATH" $(PY) -m dvc repro

api:  ## API на http://127.0.0.1:8000 (документация: /docs)
	$(PY) -m uvicorn src.api.main:app --port 8000

web:  ## сайт на http://localhost:3000 (нужен frontend/.env.local, см. frontend/.env.example)
	cd frontend && npm run dev

snapshot:  ## снимок данных для сайта без API (нужен запущенный make api)
	cd frontend && npm run snapshot

channel:  ## пост в Telegram-канал с новыми ценами (после weekly; без токена только печатает)
	$(PY) -m scripts.run_channel

test:  ## тесты
	$(PY) -m pytest -q
