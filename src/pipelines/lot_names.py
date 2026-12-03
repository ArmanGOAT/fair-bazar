"""Разбор названия лота: продавец и товар.

Сначала простые правила (regex + транслитерация).
LLM вызывается только для лотов, которые правила не разобрали.
"""
import re

# Русская и узбекская кириллица -> латиница. Нужна, чтобы «Навоиазот» и «Navoiazot» совпали.
CYR_TO_LAT = {
    "а": "a", "б": "b", "в": "v", "г": "g", "ғ": "g", "д": "d", "е": "e", "ё": "yo",
    "ж": "j", "з": "z", "и": "i", "й": "y", "к": "k", "қ": "q", "л": "l", "м": "m",
    "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ў": "o",
    "ф": "f", "х": "x", "ҳ": "h", "ц": "s", "ч": "ch", "ш": "sh", "щ": "sh", "ъ": "",
    "ы": "i", "ь": "", "э": "e", "ю": "yu", "я": "ya",
}

# Название продавца стоит в кавычках: АО «Узбекнефтегаз», MChJ "Gaz Trade"
SELLER_PATTERN = re.compile(r"[«\"“]([^»\"”]+)[»\"”]")
# Форма компании перед названием: ООО Шуртанский ГХК, АО Узметкомбинат (бывает смесь кириллицы и латиницы: «АO»)
LEGAL_FORM_PATTERN = re.compile(r"\b(ООО|ОАО|АО|AO|АO|ЧП|МЧЖ|MChJ|AJ|QK|XK|ХК)\s+(.+)$")

# Ключевые слова товаров — уже в нормализованном виде (латиница, нижний регистр)
PRODUCT_KEYWORDS = {
    "propane": ["propan", "sjijenniy gaz", "suyultirilgan gaz"],  # пропан / сжиженный газ
    "ai92": ["ai 92", "ai92", "a 92"],  # АИ-92, А-92
    "flour": ["muka", "un", "uni"],  # «un» / «bug'doy uni» — мука по-узбекски
    # Порядок важен: мука проверяется раньше пшеницы («bug'doy uni» — это мука, а не пшеница)
    "wheat": ["pshenisa", "bugdoy"],  # пшеница (ц -> s после нормализации) / bug'doy
    "sugar": ["saxar", "shakar"],  # сахар / shakar; граница слова не даёт спутать с «сахарного тростника»
    "urea": ["karbamid"],  # Карбамид
    "nitrate": ["selitra"],  # Аммиачная селитра
    "ammophos": ["ammofos"],  # Аммофос
    "potash": ["kaliy xloristiy", "xloristiy kaliy", "kaliy xlorid"],  # Калий хлористый
    "copper": ["med katodnaya", "katod mis"],  # Медь катодная
    "barley": ["yachmen", "arpa"],  # Ячмень
    "amsulfate": ["sulfat ammoniya", "ammoniy sulfat"],  # Сульфат аммония
    "superphosphate": ["superfosfat"],  # Суперфосфат
    "fueloil": ["mazut"],  # Топочный мазут
    "kerosene": ["kerosin"],  # Керосин технический
    "crude": ["neft"],  # Нефть
}


def normalize(text: str) -> str:
    """Приводит текст к виду для сравнения: латиница, нижний регистр, без знаков."""
    if not isinstance(text, str):
        return ""  # пустая ячейка в таблице биржи
    text = text.lower()
    letters = [CYR_TO_LAT.get(char, char) for char in text]
    text = "".join(letters)
    text = re.sub(r"['‘’ʻʼ`]", "", text)     # o‘zbek -> ozbek
    text = re.sub(r"[^a-z0-9 ]", " ", text)  # кавычки, дефисы и т. п. -> пробел
    return " ".join(text.split())


def extract_seller(lot_name: str) -> str | None:
    """Продавец из названия по 3 правилам (без LLM):
    1) в кавычках:            Сжиженный газ, АО «Узбекнефтегаз»  -> Узбекнефтегаз
    2) после формы компании:  Сжиженный газ ООО Шуртанский ГХК   -> Шуртанский ГХК
    3) после последней запятой: Сжиженный газ, Ферганский НПЗ    -> Ферганский НПЗ
    """
    if not isinstance(lot_name, str):
        return None
    match = SELLER_PATTERN.search(lot_name)
    if match:
        return match.group(1).strip()
    match = LEGAL_FORM_PATTERN.search(lot_name)
    if match:
        return match.group(2).strip()
    if "," in lot_name:
        return lot_name.rsplit(",", 1)[1].strip() or None
    return None


def detect_product(lot_name: str) -> str | None:
    text = normalize(lot_name)
    for product, words in PRODUCT_KEYWORDS.items():
        for word in words:
            if re.search(rf"\b{word}\b", text):
                return product
    return None


def match_seller(name: str, known_sellers: list[str], min_score: int = 85) -> str | None:
    """Находит продавца среди уже известных, даже если он написан другим алфавитом."""
    from rapidfuzz import fuzz, process

    if not known_sellers:
        return None
    choices = {normalize(seller): seller for seller in known_sellers}
    best = process.extractOne(normalize(name), list(choices), scorer=fuzz.ratio)
    if best is None or best[1] < min_score:
        return None
    return choices[best[0]]


def parse_lot_name(lot_name: str, known_sellers: list[str] | None = None, use_llm: bool = True) -> dict:
    """Продавец и товар из названия лота. source показывает, кто разобрал: правила или LLM."""
    seller = extract_seller(lot_name)
    product = detect_product(lot_name)
    source = "rules"

    if seller and known_sellers:
        seller = match_seller(seller, known_sellers) or seller

    if use_llm and (seller is None or product is None):
        from src.llm.lot_parser import parse_lot_with_llm

        info = parse_lot_with_llm(lot_name)
        seller = seller or info.seller or None
        product = product or (info.product if info.product != "other" else None)
        source = "llm"

    return {"seller": seller, "product": product, "source": source}
