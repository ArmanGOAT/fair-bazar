"""Отчёты: метрики каждого компонента -> reports/metrics/<компонент>.json -> reports/SUMMARY.md."""
import json
from datetime import datetime
from pathlib import Path

from src.config import METRICS_DIR, REPORTS_DIR


def _fmt(value) -> str:
    if value is None:
        return "—"
    if isinstance(value, float):
        return f"{value:.3f}"
    return str(value)


def save_metrics(component: str, rows: list[dict]) -> Path:
    """rows: [{"metric": "...", "model": 0.91, "baseline": 0.86, "target": "0.85–0.95"}]"""
    METRICS_DIR.mkdir(parents=True, exist_ok=True)
    payload = {"component": component, "updated": datetime.now().isoformat(timespec="seconds"), "rows": rows}
    path = METRICS_DIR / f"{component}.json"
    # ASCII-экранирование кириллицы: иначе DVC считает файл двоичным и не показывает метрики
    path.write_text(json.dumps(payload, ensure_ascii=True, indent=2), encoding="utf-8")
    build_summary()
    return path


def build_summary() -> Path:
    lines = [
        "# Метрики моделей",
        "",
        "Собирается автоматически из `reports/metrics/*.json` (`python -m scripts.run_evaluate`).",
        "",
        "| Компонент | Метрика | Модель | Бейзлайн | Цель | Обновлено |",
        "|---|---|---|---|---|---|",
    ]
    for path in sorted(METRICS_DIR.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        for row in data["rows"]:
            lines.append(
                f"| {data['component']} | {row['metric']} | {_fmt(row.get('model'))} | "
                f"{_fmt(row.get('baseline'))} | {row.get('target', '')} | {data['updated'][:10]} |"
            )
    path = REPORTS_DIR / "SUMMARY.md"
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return path
