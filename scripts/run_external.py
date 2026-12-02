"""Внешние данные: курсы ЦБ, мировые цены, погода, недельные сводки биржи.

Докачивает только новое. Отдельный шаг, чтобы DVC пересчитывал модели только при изменении данных.
    python -m scripts.run_external
"""
from src.pipelines import digests, external


def main() -> None:
    external.update_all()  # курсы ЦБ, мировые цены, погода
    digests.run()          # недельные сводки биржи (скачиваются только новые)


if __name__ == "__main__":
    main()
