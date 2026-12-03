#!/usr/bin/env bash
# Демо с одной машины (macOS / Linux): API + сайт (production-сборка) + публичный https-адрес через Cloudflare Tunnel.
# Кнопки в Telegram-канале ведут на этот адрес, а он — на сайт на этой машине. Версия для Windows — scripts/demo.ps1.
#
# Запуск из корня проекта:
#     scripts/demo.sh               # всё вместе
#     scripts/demo.sh --skip-build  # сайт уже собран
#     scripts/demo.sh --no-tunnel   # только локально, без публичного адреса
#     scripts/demo.sh --no-post     # без постов в Telegram-канал
#
# Нужно один раз:
#     brew install python@3.12 node cloudflared
#     make install                  # .venv, пакеты Python, npm ci
#     make all                      # таблицы в data/processed (первый раз 15–25 минут)
#     .env в корне (токен бота, TELEGRAM_CHANNEL_ID) — его нет в git, передайте лично
#
# Скрипт сам пишет публичный адрес в .env (SITE_URL) и обновляет Telegram-канал: удаляет прежние посты бота
# (их ссылки вели на старый адрес) и публикует последнюю неделю с новым адресом (--no-post — не трогать канал).
# Пока скрипт работает, Mac не засыпает (caffeinate). Остановка: Enter или Ctrl+C.
set -euo pipefail

SKIP_BUILD=0
NO_TUNNEL=0
NO_POST=0
SITE_PORT=3000
API_PORT=8000
for arg in "$@"; do
    case "$arg" in
        --skip-build) SKIP_BUILD=1 ;;
        --no-tunnel)  NO_TUNNEL=1 ;;
        --no-post)    NO_POST=1 ;;
        *) echo "Неизвестный параметр: $arg"; exit 1 ;;
    esac
done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
PY="$ROOT/.venv/bin/python"
LOGS="$ROOT/logs"
mkdir -p "$LOGS"
PIDS=()

port_busy() {
    if command -v lsof >/dev/null 2>&1; then
        lsof -iTCP:"$1" -sTCP:LISTEN -t >/dev/null 2>&1
    else
        curl -s -o /dev/null -m 1 "http://127.0.0.1:$1/"
    fi
}

wait_http() {  # wait_http URL SECONDS
    for _ in $(seq 1 "$2"); do
        code=$(curl -s -o /dev/null -m 2 -w "%{http_code}" "$1" || true)
        if [ -n "$code" ] && [ "$code" != "000" ] && [ "$code" -lt 500 ]; then return 0; fi
        sleep 1
    done
    return 1
}

kill_tree() {  # npm -> sh -> node и python -> uvicorn: гасим всё дерево
    local pid=$1 child
    for child in $(pgrep -P "$pid" 2>/dev/null || true); do kill_tree "$child"; done
    kill "$pid" 2>/dev/null || true
}

cleanup() {
    trap - EXIT INT TERM
    for pid in "${PIDS[@]:-}"; do [ -n "$pid" ] && kill_tree "$pid"; done
    echo "Демо остановлено"
}

set_env_line() {  # set_env_line FILE KEY VALUE — заменить или дописать строку KEY=VALUE
    local file=$1 key=$2 value=$3 tmp
    tmp="$(mktemp)"
    touch "$file"
    awk -v k="$key" -v v="$value" '
        BEGIN { done = 0 }
        $0 ~ "^[[:space:]]*" k "[[:space:]]*=" { print k "=" v; done = 1; next }
        { print }
        END { if (!done) print k "=" v }
    ' "$file" > "$tmp"
    mv "$tmp" "$file"
}

# ---------- проверки ----------
problems=()
[ -x "$PY" ] || problems+=("Нет .venv: make install")
[ -f data/processed/index_table.parquet ] || problems+=("Нет таблиц в data/processed: make all")
command -v npm >/dev/null 2>&1 || problems+=("Нет Node.js: brew install node")
if [ "$NO_TUNNEL" = 0 ] && ! command -v cloudflared >/dev/null 2>&1; then
    problems+=("Нет cloudflared: brew install cloudflared")
fi
for port in "$SITE_PORT" "$API_PORT"; do
    if port_busy "$port"; then problems+=("Порт $port занят — остановите dev-сервер или другой процесс на нём"); fi
done
if [ "${#problems[@]}" -gt 0 ]; then
    echo "Демо не запущено:"
    for p in "${problems[@]}"; do echo "  - $p"; done
    exit 1
fi
[ -d frontend/node_modules ] || npm --prefix frontend ci
[ -f frontend/.env.local ] || cp frontend/.env.example frontend/.env.local
set_env_line frontend/.env.local NEXT_PUBLIC_API_URL "http://127.0.0.1:$API_PORT"

trap cleanup EXIT INT TERM
if command -v caffeinate >/dev/null 2>&1; then  # macOS: не засыпать, пока работает этот скрипт
    caffeinate -dims -w $$ &
    PIDS+=($!)
fi

# ---------- 1. API ----------
echo "1/5 API на :$API_PORT"
"$PY" -m uvicorn src.api.main:app --port "$API_PORT" > "$LOGS/demo-api.log" 2>&1 &
PIDS+=($!)
wait_http "http://127.0.0.1:$API_PORT/health" 30 || { echo "API не поднялся: logs/demo-api.log"; exit 1; }

# ---------- 2. сборка сайта (API уже работает) ----------
if [ "$SKIP_BUILD" = 0 ]; then
    echo "2/5 Сборка сайта (1-2 минуты)"
    npm --prefix frontend run build > "$LOGS/demo-build.log" 2>&1 || { echo "Сборка сайта упала: logs/demo-build.log"; exit 1; }
else
    echo "2/5 Сборка пропущена (--skip-build)"
fi

# ---------- 3. сайт ----------
echo "3/5 Сайт на :$SITE_PORT"
npm --prefix frontend run start -- -p "$SITE_PORT" > "$LOGS/demo-site.log" 2>&1 &
PIDS+=($!)
wait_http "http://127.0.0.1:$SITE_PORT/" 60 || { echo "Сайт не поднялся: logs/demo-site.log"; exit 1; }

# ---------- 4. туннель ----------
if [ "$NO_TUNNEL" = 1 ]; then
    echo "4/5 Туннель пропущен (--no-tunnel). Сайт: http://localhost:$SITE_PORT"
    read -r -p "Enter — остановить демо " _ || true
    exit 0
fi

echo "4/5 Публичный адрес через Cloudflare Tunnel"
TUNNEL_LOG="$LOGS/demo-tunnel.log"
rm -f "$TUNNEL_LOG"
# http2 (TCP 443) вместо QUIC (UDP): во многих сетях UDP закрыт, и туннель не подключается
cloudflared tunnel --no-autoupdate --protocol http2 --url "http://localhost:$SITE_PORT" > "$TUNNEL_LOG" 2>&1 &
PIDS+=($!)
PUBLIC_URL=""
for _ in $(seq 1 60); do
    sleep 1
    PUBLIC_URL=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$TUNNEL_LOG" 2>/dev/null | head -n 1 || true)
    [ -n "$PUBLIC_URL" ] && break
done
[ -n "$PUBLIC_URL" ] || { echo "Туннель не выдал адрес: logs/demo-tunnel.log"; exit 1; }
wait_http "$PUBLIC_URL" 60 || echo "Адрес выдан, но пока не отвечает — подождите минуту"

set_env_line .env SITE_URL "$PUBLIC_URL"

# ---------- 5. Telegram-канал: старые посты со старой ссылкой — долой, новые — с этим адресом ----------
if [ "$NO_POST" = 1 ]; then
    echo "5/5 Канал не трогаем (--no-post)"
else
    echo "5/5 Telegram-канал: удаляю прежние посты бота и публикую с новым адресом"
    "$PY" -m scripts.run_channel --replace || echo "Посты не обновлены — см. сообщение выше"
fi

cat <<EOF

Демо работает:
  Сайт для всех:  $PUBLIC_URL
  Локально:       http://localhost:$SITE_PORT   API: http://127.0.0.1:$API_PORT/docs
  SITE_URL записан в .env

Канал вручную (в другом окне терминала, из корня проекта):
  .venv/bin/python -m scripts.run_channel --dry-run   # проверить текст и ссылки
  .venv/bin/python -m scripts.run_channel --replace   # заменить посты ещё раз

Адрес меняется при каждом запуске туннеля: кнопки старых постов перестанут открываться.
«Спросить ИИ» и «Проверить причины с ИИ» с чужих телефонов не работают: они ходят в API на 127.0.0.1.

EOF
read -r -p "Enter — остановить демо " _ || true
