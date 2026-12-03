"""Пост в публичный Telegram-канал с новыми ценами недели (запускать после run_weekly).

    python -m scripts.run_channel --dry-run   # показать пост, ничего не отправлять
    python -m scripts.run_channel             # отправить, если есть новые недели
    python -m scripts.run_channel --force     # отправить последние недели заново (игнорировать историю постов)
    python -m scripts.run_channel --replace   # удалить прежние посты бота и опубликовать заново (новый адрес сайта)

Нужны TELEGRAM_BOT_TOKEN, TELEGRAM_CHANNEL_ID и SITE_URL — в окружении или в .env в корне проекта.
"""
import os
import sys

from src.channel import telegram
from src.config import ROOT


def load_dotenv(path=ROOT / ".env") -> None:
    """Читает KEY=VALUE из .env, не перетирая то, что уже задано в окружении."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        value = value.split(" #", 1)[0].strip().strip('"').strip("'")  # комментарий в конце строки
        if value:
            os.environ.setdefault(key.strip(), value)


def main() -> None:
    load_dotenv()
    telegram.run(
        token=os.getenv("TELEGRAM_BOT_TOKEN"),
        chat_id=os.getenv("TELEGRAM_CHANNEL_ID"),
        site_url=os.getenv("SITE_URL"),
        dry_run="--dry-run" in sys.argv,
        force="--force" in sys.argv,
        replace="--replace" in sys.argv,
    )


if __name__ == "__main__":
    main()
