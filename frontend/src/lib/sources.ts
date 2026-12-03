// Откуда берутся цифры разбивки цены. Источники мировых цен совпадают с WORLD_SOURCES в src/config.py.
// Доставка, НДС и пошлина — не из внешних рядов: это оценки и ставки, которые ещё проверяются.
import type { ProductId } from "./types";

export type SourceText = { ru: string; uz: string; url: string };

export const EXCHANGE_SOURCE: SourceText = {
  ru: "Товарная биржа UZEX: котировки и сделки за неделю",
  uz: "UZEX tovar birjasi: haftalik kotirovkalar va bitimlar",
  url: "https://uzex.uz/",
};

export const FX_SOURCE: SourceText = {
  ru: "Центральный банк РУз: курс доллара к суму на неделю",
  uz: "O‘zbekiston Respublikasi Markaziy banki: haftalik dollar kursi",
  url: "https://cbu.uz/ru/arkhiv-kursov-valyut/",
};

export const WORLD_SOURCE: Partial<Record<ProductId, SourceText>> = {
  propane: {
    ru: "EIA (Минэнерго США), ряд EER_EPLLPA_PF4_Y44MB_DPG, $/галлон → $/т",
    uz: "EIA (AQSh Energetika vazirligi), qator EER_EPLLPA_PF4_Y44MB_DPG, $/gallon → $/t",
    url: "https://www.eia.gov/",
  },
  ai92: {
    ru: "EIA (Минэнерго США), ряд EER_EPMRU_PF4_Y35NY_DPG, $/галлон → $/т",
    uz: "EIA (AQSh Energetika vazirligi), qator EER_EPMRU_PF4_Y35NY_DPG, $/gallon → $/t",
    url: "https://www.eia.gov/",
  },
  wheat: {
    ru: "Всемирный банк, «Wheat, US HRW», помесячно → по неделям",
    uz: "Jahon banki, «Wheat, US HRW», oylik → haftalik",
    url: "https://www.worldbank.org/en/research/commodity-markets",
  },
  sugar: {
    ru: "Всемирный банк, «Sugar, world», $/кг → $/т",
    uz: "Jahon banki, «Sugar, world», $/kg → $/t",
    url: "https://www.worldbank.org/en/research/commodity-markets",
  },
  flour: {
    ru: "FAO, «Wheat (milling, d.a.p. Saryagash station)»",
    uz: "FAO, «Wheat (milling, d.a.p. Saryagash station)»",
    url: "https://www.fao.org/giews/food-prices/",
  },
};
