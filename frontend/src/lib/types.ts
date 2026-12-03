// Типы повторяют ответы FastAPI (src/api/main.py) и контракт данных из README.
// Если бэкенд поменяет поля — править здесь и в src/lib/api.ts.

/** Настоящие товары биржи и демо-макеты (demo_*): их цифры выдуманы, см. src/lib/demo.ts. */
export type ProductId =
  | "propane" | "ai92" | "flour" | "wheat" | "sugar" | "urea" | "nitrate" | "ammophos" | "potash" | "copper" | "barley" | "amsulfate" | "superphosphate" | "fueloil" | "kerosene" | "crude"
  | "demo_rice" | "demo_oil" | "demo_meat" | "demo_milk" | "demo_potato" | "demo_eggs";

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
  anomaly_pctl: number | null; // насколько странно ведёт себя рынок (0..1); null — нет сводки биржи
  prob_exit: number; // вероятность выйти за норму на следующей неделе (0..1)
  alert_regulator: string; // "" — тревоги нет
  alert_public: string;
  /** Метод нормы: "baseline" (формула) или "model". В /index?method=model — всегда "model" (чувствительный коридор). */
  method?: string;
  /** Есть недельная сводка биржи: Isolation Forest оценил неделю. false — anomaly_pctl = null, «нет данных». */
  has_digest?: boolean;
  /** Что выбилось сильнее всего (недели с баллом ≥ 0,95). */
  anomaly_reason?: string;
  anomaly_reason_uz?: string;
  /** Риск выйти за коридор на следующей неделе — история по неделям (≈ 3 года). */
  risk?: number | null;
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
  explanation_ru: string;
  explanation_uz: string;
  causes: Cause[];
  sources: Source[];
}

/** GET /investigate/{product}/{week} — состояние фонового разбора ИИ-агентом. */
export interface InvestigationStatus {
  status: "none" | "running" | "ready" | "failed";
  error: string | null;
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
  /** Дата первого лота, если данных о лотах меньше, чем окно расчёта (28 дней); иначе null. */
  since?: string | null;
}

/** POST /ask — «Спросить ИИ». mode: "llm" — ответила локальная модель, "auto" — модель выключена, сводка кодом. */
export interface AskResponse {
  answer: string;
  mode: "llm" | "auto";
}

/** Ответ /breakdown/{product}: из чего сложилась цена, сум за тонну. */
export interface Breakdown {
  mid: number;
  product: ProductId;
  week: string;
  price: number;
  high: number;
  parity: number;
  unexplained: number;
  steps: { key: "world" | "transport" | "taxes" | "market" | "band" | "unexplained"; value: number }[];
  price_below_norm: boolean;
  /** Обычный объём торгов, т в неделю (медиана сводок биржи); null — объёмов нет. */
  typical_week_t?: number | null;
  /** Исходные значения шагов (из API): для блока «Откуда взялись цифры». */
  inputs: { world_usd: number; transport_usd: number; usd_uzs: number; duty: number; vat: number };
}
