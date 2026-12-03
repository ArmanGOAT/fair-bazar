# Установка и запуск на любой машине

Пошагово для **Windows** и **macOS / Linux**: от чистого компьютера до сайта, Telegram-канала и демо с публичной ссылкой.
Команды для Windows — PowerShell, для macOS / Linux — терминал (bash/zsh). Все команды — из корня проекта.

| Шаг | Что получится | Время |
|---|---|---|
| [1. Программы](#1-программы) | Python, Node.js, git, cloudflared | 10 мин |
| [2. Проект и пакеты](#2-проект-и-пакеты) | `.venv` и пакеты сайта | 5–10 мин |
| [3. Секреты](#3-секреты-env-и-frontendenvlocal) | `.env`, `frontend/.env.local` | 2 мин |
| [4. Данные](#4-данные) | таблицы в `data/processed` | 15–25 мин в первый раз |
| [5. Запуск](#5-запуск-api-и-сайта) | API и сайт на этой машине | 1 мин |
| [6. Telegram-канал](#6-telegram-канал) | пост с ценами недели | 5 мин |
| [7. Демо с публичной ссылкой](#7-демо-с-одной-машины-с-публичной-ссылкой) | сайт доступен с любых телефонов | 3 мин |
| [8. ИИ (по желанию)](#8-ии-ollama-по-желанию) | «Спросить ИИ», разбор причин | 15 мин + скачивание ~8 ГБ |
| [9. Если что-то не так](#9-если-что-то-не-так) | частые ошибки | — |

---

## 1. Программы

| Что | Версия | Windows | macOS |
|---|---|---|---|
| Python | **3.11 или 3.12** | `winget install Python.Python.3.12` | `brew install python@3.12` |
| Node.js | 20+ | `winget install OpenJS.NodeJS.LTS` | `brew install node` |
| git | любая | `winget install Git.Git` | есть в Xcode Command Line Tools |
| cloudflared | любая | `winget install --id Cloudflare.cloudflared` | `brew install cloudflared` |

- **Не берите Python 3.13+**: у части пакетов (LightGBM, pyarrow) может не быть готовых сборок. На Windows с несколькими
  версиями Python выбирайте нужную через `py -3.12`.
- `cloudflared` нужен только для демо с публичной ссылкой (шаг 7).
- На Linux — пакетным менеджером дистрибутива; cloudflared: https://github.com/cloudflare/cloudflared/releases.
- После установки откройте **новое** окно терминала, чтобы обновился PATH.

## 2. Проект и пакеты

**macOS / Linux**
```bash
git clone <адрес репозитория> fair-bazar && cd fair-bazar
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm --prefix frontend ci
```
`make install` делает то же, но берёт `python3` — на Mac это может оказаться другая версия Python.

**Windows**
```powershell
git clone <адрес репозитория> fair-bazar; cd fair-bazar
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
npm --prefix frontend ci
```

- Полный `requirements.txt` — около 450 МБ. Jupyter (~200 МБ) нужен только для ноутбуков в `experiments/`;
  без него: удалите строку `jupyter` из копии файла и ставьте из неё.
- Только посмотреть сайт на демо-данных: хватит `npm --prefix frontend ci` — Python не нужен (сайт берёт снимок
  `frontend/src/data/snapshot.json`).
- Проверка: `make test` или `.venv\Scripts\python -m pytest -q` — все тесты должны пройти.

## 3. Секреты: `.env` и `frontend/.env.local`

Оба файла **в `.gitignore`**: в git их нет, на новую машину их переносят лично (не в чат и не в репозиторий).

**`.env`** в корне — шаблон `.env.example`:
```
TELEGRAM_BOT_TOKEN=      # токен бота от @BotFather (шаг 6)
TELEGRAM_CHAT_ID=        # чат команды для технических тревог сбора (необязательно)
TELEGRAM_CHANNEL_ID=     # публичный канал с ценами: @fairbazar_notifier
SITE_URL=                # https-адрес сайта для кнопок в канале; демо-скрипт пишет его сам
```
Пустые строки можно оставить пустыми. Скрипт канала читает `.env` сам; для остальных скриптов
на macOS / Linux: `set -a; source .env; set +a`.

**`frontend/.env.local`** — одна строка (скопируйте `frontend/.env.example`):
```
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```
Без неё сайт показывает снимок данных из git, а не живые данные из API.

## 4. Данные

Таблицы `data/processed` в git не хранятся — их собирает конвейер. Порядок:

| Шаг | macOS / Linux | Windows | Время |
|---|---|---|---|
| Биржа + история недельных цен | `make quotes` | `.venv\Scripts\python -m scripts.run_daily --quotes` | < 1 мин |
| Курсы ЦБ, мировые цены, погода, сводки | `make external` | `.venv\Scripts\python -m scripts.run_external` | 10–20 мин в первый раз, потом секунды |
| Модели: нормальная цена, индекс, тревоги | `make weekly` | `.venv\Scripts\python -m scripts.run_weekly --no-download` | < 1 мин |
| Проверка моделей → `reports/SUMMARY.md` | `make eval` | `.venv\Scripts\python -m scripts.run_evaluate` | 1–2 мин |

`make all` делает все четыре по порядку. Повторные запуски докачивают только новые недели.
Сделки с биржи копятся в `data/history/*.csv` сами (GitHub Actions, README → «Расписание сбора») —
перед запуском делайте `git pull`.

## 5. Запуск API и сайта

Два окна терминала:

| | macOS / Linux | Windows |
|---|---|---|
| API (http://127.0.0.1:8000/docs) | `make api` | `.venv\Scripts\python -m uvicorn src.api.main:app --port 8000` |
| Сайт (http://localhost:3000) | `make web` | `npm --prefix frontend run dev` |

- После нового прогона конвейера API сразу отдаёт новые таблицы, но сайт кэширует ответы API на 5 минут.
  Увидеть новые цифры сразу: остановите сайт, удалите `frontend/.next/dev/cache/fetch-cache`, запустите снова.
- Регулятор на сайте: демо-пароль `demo`.

## 6. Telegram-канал

Бот публикует **отдельный пост на каждый товар** с торгами на новой неделе: картинка-карточка как на сайте (вердикт, цена и норма, полоска «из чего цена») и подпись — сначала на узбекском (новый латинский алфавит: ş, ç, ö, ğ), затем на русском. Кнопка «Batafsil · Подробнее» ведёт на страницу товара. Один раз:

1. **Бот**: в Telegram — @BotFather → `/newbot` → скопируйте токен в `.env` (`TELEGRAM_BOT_TOKEN`).
2. **Канал**: создайте публичный канал, его `@имя` — в `.env` (`TELEGRAM_CHANNEL_ID`).
3. **Права**: канал → Администраторы → Добавить → бот → включить «Публикация сообщений».
4. **Адрес сайта**: `SITE_URL` в `.env` — публичный `https://…` (для демо его пишет скрипт из шага 7).
   Telegram не принимает в кнопках `localhost` и `http://` — без https пост выйдет без кнопок.

Каждую неделю, после `make weekly`:

| | macOS / Linux | Windows |
|---|---|---|
| Посмотреть посты, ничего не отправляя (картинки — в `data/processed/channel_preview/`) | `.venv/bin/python -m scripts.run_channel --dry-run` | `.venv\Scripts\python -m scripts.run_channel --dry-run` |
| Отправить | `make channel` | `.venv\Scripts\python -m scripts.run_channel` |
| Отправить ту же неделю заново | `... -m scripts.run_channel --force` | `... -m scripts.run_channel --force` |
| Удалить прежние посты бота и опубликовать заново | `... -m scripts.run_channel --replace` | `... -m scripts.run_channel --replace` |

- Пост выходит только по товарам, у которых были торги на последней неделе; остальные пропускаются до новых торгов.
- Статусы как на сайте: 🟢 меньше 5% необъяснённой цены, 🟡 5–10%, 🔴 10% и больше; ⚠️ — публичная тревога конвейера.
- Что уже опубликовано и id постов — в `data/processed/channel_state.json`: повторный запуск без новой недели ничего не шлёт,
  а `--replace` знает, какие посты удалить. Telegram даёт боту удалять посты не старше 48 часов: более старые остаются в канале.
  Этот файл тоже не в git — на новой машине первая же неделя уйдёт в канал ещё раз (удалите старый пост или перенесите файл).
- Проверить бота, не отправляя пост: ошибка «member list is inaccessible» значит, что бот ещё не администратор канала.

## 7. Демо с одной машины с публичной ссылкой

Скрипт поднимает API, собирает и запускает сайт (production-сборка) и открывает Cloudflare Tunnel — сайт становится
доступен по адресу вида `https://случайные-слова.trycloudflare.com` с любого телефона. Адрес пишется в `.env` как `SITE_URL`.

| | macOS / Linux | Windows |
|---|---|---|
| Всё вместе | `scripts/demo.sh` | `powershell -ExecutionPolicy Bypass -File scripts\demo.ps1` |
| Сайт уже собран | `scripts/demo.sh --skip-build` | `... scripts\demo.ps1 -SkipBuild` |
| Только локально | `scripts/demo.sh --no-tunnel` | `... scripts\demo.ps1 -NoTunnel` |
| Не трогать канал | `scripts/demo.sh --no-post` | `... scripts\demo.ps1 -NoPost` |
| Погасить остатки демо (после Ctrl+C или закрытого окна) | — | `... scripts\demo.ps1 -Stop` |

Порядок на демо:
1. Освободите порты 3000 и 8000 (остановите `make api` / `make web`, если запущены).
2. Запустите скрипт и дождитесь «Демо работает» — он напечатает публичный адрес.
3. Канал скрипт обновляет сам (шаг 5/5): удаляет прежние посты бота и публикует последнюю неделю с новым адресом.
4. Не закрывайте окно скрипта и не давайте машине уснуть до конца демо. На macOS скрипт сам держит Mac без сна
   (`caffeinate`), но закрытая крышка на батарее всё равно его усыпит. Остановка — Enter; после Ctrl+C на Windows
   процессы остаются — их гасит `scripts\demo.ps1 -Stop`.

Важно про ссылки:
- **Ссылки работают, пока скрипт запущен.** Остановили или машина уснула — кнопки в канале не открываются.
- **Каждый запуск даёт новый адрес** — поэтому скрипт при запуске заменяет посты бота: старые со старой ссылкой удаляет,
  новые публикует с новой. Посты, отправленные до этой версии (без сохранённых id), удалите в канале вручную один раз.
- Постоянный адрес: бесплатный статический домен ngrok или именованный туннель Cloudflare (нужны аккаунт и домен).
- «Спросить ИИ» и «Проверить причины с ИИ» с чужих телефонов не работают: эти кнопки обращаются к API на `127.0.0.1`
  прямо из браузера посетителя. Страницы товаров, графики и регулятор работают.

Логи демо: `logs/demo-*.log`.

## 8. ИИ: Ollama (по желанию)

Всё, кроме объяснений ИИ, работает без него. Для «Спросить ИИ» и разбора причин:
1. Установите Ollama: https://ollama.com (Windows и macOS; на Mac с Apple Silicon работает быстро).
2. Скачайте модели (~8 ГБ и ~1 ГБ):
   ```bash
   ollama pull gemma3:12b
   ollama pull bge-m3
   ```
3. Запустите `ollama serve` (на Mac и Windows приложение запускает его само) и перезапустите API.

Другая модель: переменная `LLM_MODEL`, например `LLM_MODEL=llama3.1:8b` (`src/config.py`).

## 9. Если что-то не так

| Симптом | Причина и что делать |
|---|---|
| `pip install` падает на lightgbm / pyarrow | Слишком новый Python. Пересоздайте `.venv` на 3.11 или 3.12. |
| `No module named ...` | Пакеты не установлены в `.venv` или скрипт запущен не из `.venv`. Повторите шаг 2. |
| Сайт показывает старые цифры или пустой товар | Таблицы собраны до появления товара или сработал кэш сайта — `make weekly`, затем очистка кэша (шаг 5). |
| «Демо-данные» / «снимок» на сайте | Нет `frontend/.env.local` или API не запущен. |
| Демо: «Порт 3000/8000 занят» | Остановите dev-сервер; на Windows найти процесс: `Get-NetTCPConnection -LocalPort 3000`. |
| Туннель: `failed to dial ... quic` | Сеть закрывает UDP. Скрипты уже используют `--protocol http2`; при ручном запуске добавьте этот флаг. |
| Пост вышел без кнопок | `SITE_URL` пустой или не `https://`. |
| Telegram: «member list is inaccessible» / «chat not found» | Бот не администратор канала или неверный `TELEGRAM_CHANNEL_ID`. |
| Кракозябры вместо русского в PowerShell | Windows PowerShell 5.1 читает `.ps1` как UTF-8 только с BOM — сохраняйте скрипты в UTF-8 with BOM. |
| `scripts/demo.sh: Permission denied` | `chmod +x scripts/demo.sh` |
