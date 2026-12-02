// Типы повторяют ответы FastAPI (src/api/main.py) и контракт данных из README.
// Если бэкенд поменяет поля — править здесь и в src/lib/api.ts.

export type ProductId = "propane" | "ai92" | "flour";

/** Одна строка /index/{product} (таблица processed/index_table). Цены — сум за тонну. */
export interface IndexRow {
  week: string; // ISO-дата понедельника недели
  product: ProductId;
  price: number; // цена на бирже
  parity: number; // импортный паритет
  low: number; // низ «нормальной цены»
  mid: number; // справедливая цена
  high: number; // верх «нормальной цены»
  art_index: number; // доля цены, которую не объясняют внешние причины (0..1)
  anomaly_pctl: number; // насколько странно ведут себя продавцы (0..1)
  prob_exit: number; // вероятность выйти за норму на следующей неделе (0..1)
  alert_regulator: string; // "" — тревоги нет
  alert_public: string;
}

/** Причина, которую проверил ИИ-агент. */
export interface Cause {
  cause_ru: string;
  cause_uz: string;
  change: string; // например "+3%"
  explains: boolean; // объясняет ли рост цены
}

export interface Source {
  title: string;
  url: string;
  date: string;
}

/** /cards/{product}/{week} — карточка объяснения от LLM-агента. */
export interface Card {
  product: ProductId;
  week: string;
  verdict: string;
  mode?: "llm" | "auto"; // auto — карточка из данных, без ИИ-агента
  explanation_ru: string;
  explanation_uz: string;
  causes: Cause[];
  sources: Source[];
}

/** /sellers/{product} — только для регулятора. */
export interface SellerShare {
  product: ProductId;
  seller: string;
  offered_t: number;
  share: number;
}

export type SellerFlagCode = "крупный_продавец" | "синхронный_рост" | "не_выставил" | "нереальная_цена";

export interface SellerFlag {
  product: ProductId;
  seller: string;
  flag: SellerFlagCode;
  details: string;
}

export interface SellersResponse {
  shares: SellerShare[];
  flags: SellerFlag[];
}

/** Одна неделя из /timeline/{product}. Цены — сум за тонну. */
export interface TimelineWeek {
  week: string;
  price: number;
  low: number;
  mid: number;
  high: number;
  art_index: number; // 0..1
  early_signal: boolean;
  alert: boolean;
}

export interface RegulatorAction {
  date: string;
  event_ru: string;
  event_uz: string;
}

/** /timeline/{product} — «машина времени». */
export interface Timeline {
  weeks: TimelineWeek[];
  regulator_actions: RegulatorAction[];
  first_signal: string | null;
}

/** POST /ask — ответ на вопрос человека. */
export interface AskResponse {
  answer: string;
  mode: "llm" | "auto";
  sources: Source[];
}
