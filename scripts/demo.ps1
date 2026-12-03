# Демо с одной машины: API + сайт (production-сборка) + публичный https-адрес через Cloudflare Tunnel.
# Кнопки в Telegram-канале ведут на этот адрес, а он — на сайт на этой машине.
#
# Запуск из корня проекта (PowerShell):
#     powershell -ExecutionPolicy Bypass -File scripts\demo.ps1
#     powershell -ExecutionPolicy Bypass -File scripts\demo.ps1 -SkipBuild   # сайт уже собран
#     powershell -ExecutionPolicy Bypass -File scripts\demo.ps1 -NoTunnel    # только локально, без публичного адреса
#     powershell -ExecutionPolicy Bypass -File scripts\demo.ps1 -NoPost      # без постов в Telegram-канал
#     powershell -ExecutionPolicy Bypass -File scripts\demo.ps1 -Stop        # погасить демо, оставшееся после Ctrl+C или закрытого окна
#
# Нужно один раз:
#     winget install --id Cloudflare.cloudflared     (туннель, аккаунт не нужен)
#     таблицы в data\processed (make all или scripts.run_daily --quotes, run_external, run_weekly)
#
# Скрипт сам пишет публичный адрес в .env (SITE_URL) и обновляет Telegram-канал: удаляет прежние посты бота
# (их ссылки вели на старый адрес) и публикует последнюю неделю с новым адресом (-NoPost — не трогать канал). Остановка: Enter в этом окне (гасит API, сайт и туннель);
# после Ctrl+C или закрытого окна процессы остаются — их гасит -Stop.
param(
    [switch]$SkipBuild,
    [switch]$NoTunnel,
    [switch]$NoPost,
    [switch]$Stop,
    [int]$SitePort = 3000,
    [int]$ApiPort = 8000
)
$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root
$Python = Join-Path $Root ".venv\Scripts\python.exe"
$Logs = Join-Path $Root "logs"
New-Item -ItemType Directory -Force $Logs | Out-Null

function Stop-Demo([object[]]$Procs) {
    foreach ($p in $Procs) {
        if ($p -and -not $p.HasExited) { taskkill /T /F /PID $p.Id | Out-Null }  # /T — вместе с дочерними (node, uvicorn)
    }
}

function Get-DemoLeftovers {
    # Только процессы демо: uvicorn с нашим API, next start из этого проекта, туннель на порт сайта
    Get-CimInstance Win32_Process | Where-Object {
        $c = $_.CommandLine
        $c -and (
            ($c -like "*uvicorn*src.api.main:app*--port $ApiPort*") -or
            ($c -like "*$Root\frontend*next*start*-p $SitePort*") -or
            ($c -like "*cloudflared*tunnel*--url http://localhost:$SitePort*")
        )
    }
}

if ($Stop) {
    $ErrorActionPreference = "Continue"  # дочерний процесс мог уже завершиться вместе с родителем — это не ошибка
    $left = @(Get-DemoLeftovers)
    foreach ($p in $left) { taskkill /T /F /PID $p.ProcessId 2>$null | Out-Null }
    Write-Host "Остановлено процессов демо: $($left.Count)"
    exit 0
}

function Wait-Http([string]$Url, [int]$Seconds) {
    for ($i = 0; $i -lt $Seconds; $i++) {
        try {
            $r = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 2
            if ($r.StatusCode -lt 500) { return $true }
        } catch { }
        Start-Sleep -Seconds 1
    }
    return $false
}

function Set-EnvLine([string]$Path, [string]$Key, [string]$Value) {
    $lines = @()
    if (Test-Path $Path) { $lines = @(Get-Content $Path -Encoding UTF8) }
    $found = $false
    $lines = @($lines | ForEach-Object {
        if ($_ -match "^\s*$Key\s*=") { $found = $true; "$Key=$Value" } else { $_ }
    })
    if (-not $found) { $lines += "$Key=$Value" }
    [IO.File]::WriteAllLines($Path, [string[]]$lines, (New-Object Text.UTF8Encoding $false))  # без BOM
}

# ---------- проверки ----------
$problems = @()
if (-not (Test-Path $Python)) { $problems += "Нет .venv: py -3.11 -m venv .venv; .venv\Scripts\python -m pip install -r requirements.txt" }
if (-not (Test-Path "data\processed\index_table.parquet")) { $problems += "Нет таблиц в data\processed: сначала соберите данные и запустите run_weekly" }
# cloudflared из PATH, а сразу после winget install (PATH ещё старый) — из папки установки
$Cloudflared = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $Cloudflared) {
    $Cloudflared = @("${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe", "$env:ProgramFiles\cloudflared\cloudflared.exe") |
        Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $NoTunnel -and -not $Cloudflared) { $problems += "Нет cloudflared: winget install --id Cloudflare.cloudflared" }
foreach ($port in @($SitePort, $ApiPort)) {
    if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) {
        $problems += "Порт $port занят — остатки прошлого демо гасит scripts\demo.ps1 -Stop; иначе остановите dev-сервер"
    }
}
if ($problems.Count) {
    Write-Host "Демо не запущено:" -ForegroundColor Red
    $problems | ForEach-Object { Write-Host "  - $_" }
    exit 1
}
if (-not (Test-Path "frontend\node_modules")) { npm --prefix frontend ci; if ($LASTEXITCODE) { exit 1 } }
if (-not (Test-Path "frontend\.env.local")) { Copy-Item "frontend\.env.example" "frontend\.env.local" }
Set-EnvLine "frontend\.env.local" "NEXT_PUBLIC_API_URL" "http://127.0.0.1:$ApiPort"

$procs = @()
try {
    # ---------- 1. API ----------
    Write-Host "1/5 API на :$ApiPort"
    $procs += Start-Process $Python -ArgumentList "-m", "uvicorn", "src.api.main:app", "--port", "$ApiPort" `
        -WorkingDirectory $Root -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput "$Logs\demo-api.log" -RedirectStandardError "$Logs\demo-api.err.log"
    if (-not (Wait-Http "http://127.0.0.1:$ApiPort/health" 30)) { throw "API не поднялся: logs\demo-api.err.log" }

    # ---------- 2. сборка сайта (API уже работает — в сборку попадут живые данные) ----------
    if (-not $SkipBuild) {
        Write-Host "2/5 Сборка сайта (1-2 минуты)"
        npm --prefix frontend run build *> "$Logs\demo-build.log"
        if ($LASTEXITCODE) { throw "Сборка сайта упала: logs\demo-build.log" }
    } else { Write-Host "2/5 Сборка пропущена (-SkipBuild)" }

    # ---------- 3. сайт ----------
    Write-Host "3/5 Сайт на :$SitePort"
    $procs += Start-Process "npm.cmd" -ArgumentList "--prefix", "frontend", "run", "start", "--", "-p", "$SitePort" `
        -WorkingDirectory $Root -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput "$Logs\demo-site.log" -RedirectStandardError "$Logs\demo-site.err.log"
    if (-not (Wait-Http "http://127.0.0.1:$SitePort/" 60)) { throw "Сайт не поднялся: logs\demo-site.err.log" }

    # ---------- 4. туннель ----------
    if ($NoTunnel) {
        Write-Host "4/5 Туннель пропущен (-NoTunnel). Сайт: http://localhost:$SitePort" -ForegroundColor Green
        Read-Host "Enter — остановить демо"
        return
    }
    Write-Host "4/5 Публичный адрес через Cloudflare Tunnel"
    $tunnelLog = "$Logs\demo-tunnel.log"
    if (Test-Path $tunnelLog) { Remove-Item $tunnelLog }
    # http2 (TCP 443) вместо QUIC (UDP): во многих сетях UDP закрыт, и туннель не подключается
    $procs += Start-Process $Cloudflared -ArgumentList "tunnel", "--no-autoupdate", "--protocol", "http2", "--url", "http://localhost:$SitePort" `
        -WorkingDirectory $Root -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput "$Logs\demo-tunnel.out.log" -RedirectStandardError $tunnelLog
    $publicUrl = $null
    for ($i = 0; $i -lt 60 -and -not $publicUrl; $i++) {
        Start-Sleep -Seconds 1
        if (Test-Path $tunnelLog) {
            $m = Select-String -Path $tunnelLog -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" | Select-Object -First 1
            if ($m) { $publicUrl = $m.Matches[0].Value }
        }
    }
    if (-not $publicUrl) { throw "Туннель не выдал адрес: logs\demo-tunnel.log" }
    if (-not (Wait-Http $publicUrl 60)) { Write-Host "Адрес выдан, но пока не отвечает — подождите минуту" -ForegroundColor Yellow }

    Set-EnvLine ".env" "SITE_URL" $publicUrl

    # ---------- 5. Telegram-канал: старые посты со старой ссылкой — долой, новые — с этим адресом ----------
    if ($NoPost) {
        Write-Host "5/5 Канал не трогаем (-NoPost)"
    } else {
        Write-Host "5/5 Telegram-канал: удаляю прежние посты бота и публикую с новым адресом"
        & $Python -m scripts.run_channel --replace
        if ($LASTEXITCODE) { Write-Host "Посты не обновлены — см. сообщение выше" -ForegroundColor Yellow }
    }

    Write-Host ""
    Write-Host "Демо работает:" -ForegroundColor Green
    Write-Host "  Сайт для всех:  $publicUrl"
    Write-Host "  Локально:       http://localhost:$SitePort   API: http://127.0.0.1:$ApiPort/docs"
    Write-Host "  SITE_URL записан в .env"
    Write-Host ""
    Write-Host "Канал вручную (в другом окне PowerShell, из корня проекта):"
    Write-Host "  .venv\Scripts\python -m scripts.run_channel --dry-run   # проверить текст и ссылки"
    Write-Host "  .venv\Scripts\python -m scripts.run_channel --replace   # заменить посты ещё раз"
    Write-Host ""
    Write-Host "Адрес меняется при каждом запуске туннеля: кнопки старых постов перестанут открываться." -ForegroundColor Yellow
    Write-Host "«Спросить ИИ» и «Проверить причины с ИИ» с чужих телефонов не работают: они ходят в API на 127.0.0.1."
    Write-Host ""
    Read-Host "Enter — остановить демо"
}
finally {
    Stop-Demo $procs
    Write-Host "Демо остановлено"
}
