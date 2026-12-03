"""LLM разбирает название лота, когда regex не справился. Ответ — строго по схеме LotInfo."""
from typing import Literal

from pydantic import BaseModel

from src.llm.client import chat_json


class LotInfo(BaseModel):
    seller: str
    product: Literal["propane", "ai92", "flour", "wheat", "sugar", "urea", "nitrate", "ammophos", "potash", "copper", "barley", "amsulfate", "superphosphate", "fueloil", "kerosene", "crude", "other"]
    grade: str
    warehouse: str


PROMPT = """Разбери название лота товарной биржи Узбекистана (УзРТСБ).
Название может быть на русском, узбекской кириллице или латинице.
Верни продавца, товар, сорт и склад. Если поля в тексте нет — пустая строка. Ничего не придумывай.

Название лота: {lot_name}"""


def parse_lot_with_llm(lot_name: str) -> LotInfo:
    """Ответ модели проверяется схемой LotInfo (при ошибке — один повтор, см. client.chat_json)."""
    return chat_json([{"role": "user", "content": PROMPT.format(lot_name=lot_name)}], LotInfo)
