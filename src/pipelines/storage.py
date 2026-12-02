"""Чтение и запись таблиц. Все таблицы лежат в data/processed в формате parquet."""
import pandas as pd

from src.config import PROCESSED_DIR


def save_table(df: pd.DataFrame, name: str) -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    df.to_parquet(PROCESSED_DIR / f"{name}.parquet", index=False)


def load_table(name: str) -> pd.DataFrame:
    path = PROCESSED_DIR / f"{name}.parquet"
    if not path.exists():
        raise FileNotFoundError(
            f"Нет таблицы {path}. Запустите пайплайн или python -m scripts.make_sample_data"
        )
    return pd.read_parquet(path)


def table_exists(name: str) -> bool:
    return (PROCESSED_DIR / f"{name}.parquet").exists()
