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
  uz: "Özbekiston Respublikasi Markaziy banki: haftalik dollar kursi",
  url: "https://cbu.uz/ru/arkhiv-kursov-valyut/",
};

export const WORLD_SOURCE: Partial<Record<ProductId, SourceText>> = {
  propane: {
    ru: "EIA (Минэнерго США), ряд EER_EPLLPA_PF4_Y44MB_DPG, $/галлон → $/т",
    uz: "EIA (AQŞ Energetika vazirligi), qator EER_EPLLPA_PF4_Y44MB_DPG, $/gallon → $/t",
    url: "https://www.eia.gov/",
  },
  ai92: {
    ru: "EIA (Минэнерго США), ряд EER_EPMRU_PF4_Y35NY_DPG, $/галлон → $/т",
    uz: "EIA (AQŞ Energetika vazirligi), qator EER_EPMRU_PF4_Y35NY_DPG, $/gallon → $/t",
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
  urea: {
    ru: "Всемирный банк, «Urea», $/т, помесячно → по неделям",
    uz: "Jahon banki, «Urea», $/t, oylik → haftalik",
    url: "https://www.worldbank.org/en/research/commodity-markets",
  },
  nitrate: {
    ru: "Всемирный банк, «Urea» × 0,74 по содержанию азота (своего ряда нет), $/т",
    uz: "Jahon banki, «Urea» × 0,74 azot miqdori böyiça (öz qatori yöq), $/t",
    url: "https://www.worldbank.org/en/research/commodity-markets",
  },
  ammophos: {
    ru: "Всемирный банк, «DAP» — ближайший аналог аммофоса, $/т",
    uz: "Jahon banki, «DAP» — ammofosning eng yaqin analogi, $/t",
    url: "https://www.worldbank.org/en/research/commodity-markets",
  },
  potash: {
    ru: "Всемирный банк, «Potassium chloride», $/т",
    uz: "Jahon banki, «Potassium chloride», $/t",
    url: "https://www.worldbank.org/en/research/commodity-markets",
  },
  copper: {
    ru: "Всемирный банк, «Copper» (LME), $/т",
    uz: "Jahon banki, «Copper» (LME), $/t",
    url: "https://www.worldbank.org/en/research/commodity-markets",
  },
  barley: {
    ru: "Всемирный банк, «Wheat, US SRW» × 0,85 (ряд ячменя прекращён в 2020), $/т",
    uz: "Jahon banki, «Wheat, US SRW» × 0,85 (arpa qatori 2020-yilda töxtatilgan), $/t",
    url: "https://www.worldbank.org/en/research/commodity-markets",
  },
  amsulfate: {
    ru: "Всемирный банк, «Urea» × 0,46 по содержанию азота (своего ряда нет), $/т",
    uz: "Jahon banki, «Urea» × 0,46 azot miqdori böyiça (öz qatori yöq), $/t",
    url: "https://www.worldbank.org/en/research/commodity-markets",
  },
  superphosphate: {
    ru: "Всемирный банк, «TSP» × 0,43 по содержанию фосфора, $/т",
    uz: "Jahon banki, «TSP» × 0,43 fosfor miqdori böyiça, $/t",
    url: "https://www.worldbank.org/en/research/commodity-markets",
  },
  fueloil: {
    ru: "Всемирный банк, нефть Brent × 6,2 (баррели в тонну с поправкой на мазут), $/т",
    uz: "Jahon banki, Brent nefti × 6,2 (barreldan tonnaga, mazut tuzatmasi bilan), $/t",
    url: "https://www.worldbank.org/en/research/commodity-markets",
  },
  kerosene: {
    ru: "EIA (Минэнерго США), ряд EER_EPJK_PF4_RGC_DPG, $/галлон → $/т",
    uz: "EIA (AQŞ Energetika vazirligi), qator EER_EPJK_PF4_RGC_DPG, $/gallon → $/t",
    url: "https://www.eia.gov/",
  },
  crude: {
    ru: "Всемирный банк, нефть Brent × 7,33 барреля/т, $/т",
    uz: "Jahon banki, Brent nefti × 7,33 barrel/t, $/t",
    url: "https://www.worldbank.org/en/research/commodity-markets",
  },
};
