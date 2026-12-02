// ДЕМО-ДАННЫЕ в формате API. Используются, пока бэкенд не подключён (NEXT_PUBLIC_API_URL не задан).
// Пропан опирается на реальные точки uzex.uz из README: 28.11.2025 — 7,2 млн, 09.01.2026 — 9,04 млн,
// после потолка 16.01.2026 — 7,67 млн. Остальное — правдоподобная иллюстрация.
import type { AskResponse, Card, IndexRow, ProductId, SellersResponse, Timeline, TimelineWeek } from "./types";

const M = 1_000_000;
const FIRST_WEEK = "2025-09-01";
const LAST_WEEK = "2026-11-23";

// [дата, цена на бирже, справедливая цена] в млн сум/т — между точками линейная интерполяция.
const ANCHORS: Record<ProductId, [string, number, number][]> = {
  propane: [
    ["2025-09-01", 6.9, 6.95],
    ["2025-11-24", 7.2, 7.15],
    ["2025-12-15", 7.9, 7.3],
    ["2026-01-05", 9.04, 7.45],
    ["2026-01-12", 7.67, 7.45],
    ["2026-03-30", 7.5, 7.35],
    ["2026-06-29", 7.0, 7.05],
    ["2026-09-07", 7.9, 7.9],
    ["2026-10-19", 9.4, 8.8],
    ["2026-11-23", 11.6, 9.52],
  ],
  ai92: [
    ["2025-09-01", 9.0, 9.0],
    ["2026-03-02", 9.1, 9.05],
    ["2026-08-03", 9.2, 9.15],
    ["2026-10-19", 9.5, 9.2],
    ["2026-11-23", 10.2, 9.1],
  ],
  flour: [
    ["2025-09-01", 4.3, 4.32],
    ["2026-02-02", 4.5, 4.45],
    ["2026-06-01", 4.35, 4.4],
    ["2026-11-23", 4.45, 4.4],
  ],
};

const BAND = 0.05; // ширина «нормальной цены» ±5%

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647 - 0.5;
  };
}

function weeks(): string[] {
  const out: string[] = [];
  const d = new Date(FIRST_WEEK + "T00:00:00Z");
  const end = new Date(LAST_WEEK + "T00:00:00Z");
  while (d <= end) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 7);
  }
  return out;
}

function interpolate(anchors: [string, number, number][], week: string): [number, number] {
  const t = Date.parse(week);
  for (let i = 0; i < anchors.length - 1; i++) {
    const [d0, p0, m0] = anchors[i];
    const [d1, p1, m1] = anchors[i + 1];
    const t0 = Date.parse(d0);
    const t1 = Date.parse(d1);
    if (t >= t0 && t <= t1) {
      const k = t1 === t0 ? 0 : (t - t0) / (t1 - t0);
      return [p0 + (p1 - p0) * k, m0 + (m1 - m0) * k];
    }
  }
  const last = anchors[anchors.length - 1];
  return [last[1], last[2]];
}

function buildIndex(product: ProductId, seed: number): IndexRow[] {
  const rnd = seeded(seed);
  const anchors = ANCHORS[product];
  const anchorDates = new Set(anchors.map((a) => a[0]));
  return weeks().map((week) => {
    let [price, mid] = interpolate(anchors, week);
    if (!anchorDates.has(week)) {
      price *= 1 + rnd() * 0.016;
      mid *= 1 + rnd() * 0.008;
    }
    const low = mid * (1 - BAND);
    const high = mid * (1 + BAND);
    const idx = price > high ? (price - high) / price : 0;
    const round = (x: number) => Math.round(x * M / 1000) * 1000;
    return {
      week,
      product,
      price: round(price),
      parity: round(mid * 0.92),
      low: round(low),
      mid: round(mid),
      high: round(high),
      art_index: Math.round(idx * 1000) / 1000,
      anomaly_pctl: Math.min(0.995, Math.round((0.4 + idx * 4) * 1000) / 1000),
      prob_exit: Math.min(0.95, Math.round((0.1 + idx * 5) * 100) / 100),
      alert_regulator: idx >= 0.05 ? "индекс выше 5%" : "",
      alert_public: idx >= 0.1 ? "индекс выше 10%" : "",
    };
  });
}

export const MOCK_INDEX: Record<ProductId, IndexRow[]> = {
  propane: buildIndex("propane", 11),
  ai92: buildIndex("ai92", 23),
  flour: buildIndex("flour", 37),
};

export const MOCK_CARDS: Record<ProductId, Card> = {
  propane: {
    product: "propane",
    week: LAST_WEEK,
    verdict: "необъяснённый рост",
    explanation_ru:
      "Мировые цены на пропан и курс сума за последний месяц почти не менялись. При этом продавцы выставили на бирже примерно на 40% меньше газа, чем обычно в это время года. Честной причины подорожания в новостях мы не нашли.",
    explanation_uz:
      "So‘nggi oyda propanning jahon narxi va so‘m kursi deyarli o‘zgarmadi. Shu bilan birga sotuvchilar birjaga odatdagidan taxminan 40% kam gaz chiqarishdi. Yangiliklarda narx oshishining asosli sababini topmadik.",
    causes: [
      { cause_ru: "Мировая цена на пропан", cause_uz: "Propanning jahon narxi", change: "+3%", explains: false },
      { cause_ru: "Курс сума к доллару", cause_uz: "So‘mning dollarga nisbatan kursi", change: "+1%", explains: false },
      { cause_ru: "Сезон (зима)", cause_uz: "Mavsum (qish)", change: "учтено в норме", explains: true },
      { cause_ru: "Запрет экспорта у соседей", cause_uz: "Qo‘shnilarda eksport taqiqi", change: "не найдено", explains: false },
      { cause_ru: "Объём газа на бирже", cause_uz: "Birjadagi gaz hajmi", change: "−40%", explains: false },
    ],
    sources: [
      { title: "Биржевые котировки: сжиженный газ (демо)", url: "#", date: "2026-11-23" },
      { title: "Курсы валют ЦБ РУз (демо)", url: "#", date: "2026-11-23" },
      { title: "EIA: пропан Mont Belvieu (демо)", url: "#", date: "2026-11-20" },
    ],
  },
  ai92: {
    product: "ai92",
    week: LAST_WEEK,
    verdict: "частично объяснено",
    explanation_ru:
      "Цена немного выше нормы. Часть роста объясняется подорожанием бензина на мировом рынке в октябре, но не весь. Пока наблюдаем: если разрыв сохранится две недели, поднимем тревогу.",
    explanation_uz:
      "Narx me’yordan biroz yuqori. O‘sishning bir qismi oktyabrda jahon bozorida benzin qimmatlashgani bilan izohlanadi, lekin hammasi emas. Kuzatamiz: farq ikki hafta saqlansa, signal beramiz.",
    causes: [
      { cause_ru: "Мировая цена на бензин", cause_uz: "Benzinning jahon narxi", change: "+4%", explains: true },
      { cause_ru: "Курс сума к доллару", cause_uz: "So‘mning dollarga nisbatan kursi", change: "+1%", explains: true },
      { cause_ru: "Объём бензина на бирже", cause_uz: "Birjadagi benzin hajmi", change: "−8%", explains: false },
    ],
    sources: [{ title: "EIA: бензин NY Harbor (демо)", url: "#", date: "2026-11-20" }],
  },
  flour: {
    product: "flour",
    week: LAST_WEEK,
    verdict: "в норме",
    explanation_ru:
      "Цена муки соответствует мировым ценам на пшеницу и курсу сума. Поводов для беспокойства нет.",
    explanation_uz:
      "Un narxi bug‘doyning jahon narxi va so‘m kursiga mos keladi. Xavotirga asos yo‘q.",
    causes: [
      { cause_ru: "Мировая цена на пшеницу", cause_uz: "Bug‘doyning jahon narxi", change: "+1%", explains: true },
      { cause_ru: "Курс сума к доллару", cause_uz: "So‘mning dollarga nisbatan kursi", change: "+1%", explains: true },
    ],
    sources: [{ title: "Всемирный банк: пшеница US HRW (демо)", url: "#", date: "2026-10-31" }],
  },
};

export const MOCK_SELLERS: Record<ProductId, SellersResponse> = {
  propane: {
    shares: [
      { product: "propane", seller: "Продавец №1 (демо)", offered_t: 18400, share: 0.46 },
      { product: "propane", seller: "Продавец №2 (демо)", offered_t: 9200, share: 0.23 },
      { product: "propane", seller: "Продавец №3 (демо)", offered_t: 6400, share: 0.16 },
      { product: "propane", seller: "Продавец №4 (демо)", offered_t: 3600, share: 0.09 },
      { product: "propane", seller: "Другие", offered_t: 2400, share: 0.06 },
    ],
    flags: [
      { product: "propane", seller: "Продавец №1 (демо)", flag: "крупный_продавец", details: "46% рынка за 28 дней (порог 35%)" },
      { product: "propane", seller: "Продавец №1 (демо)", flag: "синхронный_рост", details: "поднял стартовую цену в тот же день, что и №2, №3" },
      { product: "propane", seller: "Продавец №2 (демо)", flag: "синхронный_рост", details: "+12% к стартовой цене 17.11.2026" },
      { product: "propane", seller: "Продавец №3 (демо)", flag: "нереальная_цена", details: "старт на 22% выше медианы сделок" },
      { product: "propane", seller: "Продавец №4 (демо)", flag: "не_выставил", details: "обязан выставлять, нет лотов 7 дней" },
    ],
  },
  ai92: {
    shares: [
      { product: "ai92", seller: "Продавец №5 (демо)", offered_t: 12100, share: 0.31 },
      { product: "ai92", seller: "Продавец №6 (демо)", offered_t: 10900, share: 0.28 },
      { product: "ai92", seller: "Продавец №7 (демо)", offered_t: 8600, share: 0.22 },
      { product: "ai92", seller: "Другие", offered_t: 7400, share: 0.19 },
    ],
    flags: [{ product: "ai92", seller: "Продавец №6 (демо)", flag: "нереальная_цена", details: "старт на 16% выше медианы сделок" }],
  },
  flour: {
    shares: [
      { product: "flour", seller: "Продавец №8 (демо)", offered_t: 5200, share: 0.24 },
      { product: "flour", seller: "Продавец №9 (демо)", offered_t: 4800, share: 0.22 },
      { product: "flour", seller: "Продавец №10 (демо)", offered_t: 4300, share: 0.2 },
      { product: "flour", seller: "Другие", offered_t: 7300, share: 0.34 },
    ],
    flags: [],
  },
};

// Пропан, сентябрь 2025 – февраль 2026: демо-«машина времени» той же формы, что /timeline/propane.
function buildTimeline(): Timeline {
  const pts: [string, number][] = [
    ["2025-09-01", 6.9], ["2025-10-27", 7.0], ["2025-11-03", 7.69], ["2025-11-24", 7.2],
    ["2025-12-15", 7.9], ["2026-01-05", 9.04], ["2026-01-12", 8.2], ["2026-01-19", 7.67], ["2026-02-15", 7.5],
  ];
  const day = 86_400_000;
  const t = (d: string) => new Date(d + "T00:00:00Z").getTime();
  const weeks: TimelineWeek[] = [];
  for (let ms = t("2025-09-01"); ms <= t("2026-02-15"); ms += 7 * day) {
    const iso = new Date(ms).toISOString().slice(0, 10);
    let price = pts[pts.length - 1][1];
    for (let i = 1; i < pts.length; i++) {
      const a = t(pts[i - 1][0]), b = t(pts[i][0]);
      if (ms <= b) { price = pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (ms - a)) / (b - a); break; }
    }
    const high = 8.0 * M;
    const idx = iso >= "2025-11-03" && iso <= "2026-01-12" ? Math.max(0, (price * M - high) / (price * M)) : 0;
    const early = iso === "2025-11-03" || (iso > "2025-11-03" && iso <= "2026-01-12" && idx < 0.05);
    weeks.push({
      week: iso, price: Math.round(price * M), low: Math.round(5.5 * M), mid: Math.round(7.3 * M), high,
      art_index: iso === "2025-11-03" ? 0.058 : Math.round(idx * 1000) / 1000,
      early_signal: early && iso >= "2025-11-03" && iso <= "2026-01-05", alert: idx >= 0.05 && iso !== "2025-11-03",
    });
  }
  return {
    weeks,
    regulator_actions: [{ date: "2026-01-12", event_ru: "Потолок цены на газ", event_uz: "Gaz narxiga shift joriy etildi" }],
    first_signal: "2025-11-03",
  };
}

export const MOCK_TIMELINE: Timeline = buildTimeline();

export const MOCK_ASK: AskResponse = {
  answer:
    "Цена на газ сейчас выше нормальной: мировые цены и курс почти не менялись, а на бирже цена выросла. Часть цены пока не объясняется ничем из того, что мы проверили. Это не доказательство нарушения — решение о проверке принимает регулятор.",
  mode: "auto",
  sources: [],
};
