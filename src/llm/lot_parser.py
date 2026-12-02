"""LLM разбирает название лота, когда regex не справился. Ответ — строго по схеме LotInfo."""
from typing import Literal

from pydantic import BaseModel

from src.config import LLM_MODEL
from src.llm.client import FALLBACK, get_client


class LotInfo(BaseModel):
    seller: str
    product: Literal["propane", "ai92", "flour", "wheat", "sugar", "other"]
    grade: str
    warehouse: str


PROMPT = """Разбери название лота товарной биржи Узбекистана (УзРТСБ).
Название может быть на русском, узбекской кириллице или латинице.
Верни продавца, товар, сорт и склад. Если поля в тексте нет — пустая строка. Ничего не придумывай.

Название лота: {lot_name}"""


def parse_lot_with_llm(lot_name: str) -> LotInfo:
    response = get_client().beta.messages.parse(
        model=LLM_MODEL,
        max_tokens=4000,
        messages=[{"role": "user", "content": PROMPT.format(lot_name=lot_name)}],
        output_format=LotInfo,
        **FALLBACK,
    )
    if response.stop_reason == "refusal" or response.parsed_output is None:
        raise ValueError(f"LLM не разобрал лот: {lot_name}")
    return response.parsed_output
