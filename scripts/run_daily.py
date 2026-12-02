"""Ежедневный запуск (cron, 3 раза в день): сбор сырых снимков -> разбор.

    python -m scripts.run_daily            # страницы из config.UZEX_PAGES
    python -m scripts.run_daily --quotes   # + история недельных цен (раз в неделю достаточно)
"""
import sys

from src.pipelines import collect_uzex, parse_uzex


def main() -> None:
    collect_uzex.run()
    if "--quotes" in sys.argv:
        collect_uzex.fetch_quote_history()
    parse_uzex.run()


if __name__ == "__main__":
    main()
