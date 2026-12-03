"""Проверка по таможне: докачать ввоз из UN Comtrade и собрать frontend/src/data/customs.json.

    python -m scripts.run_customs             # докачать новые месяцы + собрать JSON
    python -m scripts.run_customs --no-download   # только собрать JSON из сохранённых данных
"""
import sys

from src.pipelines import customs


def main() -> None:
    imports = None if "--no-download" in sys.argv else customs.update_imports()
    result = customs.build_json(imports)
    for product, data in result["products"].items():
        last = data["months"][-1] if data["months"] else None
        print(f"[customs] {product}: {len(data['months'])} мес., последний {last['month'] if last else '—'}")


if __name__ == "__main__":
    main()
