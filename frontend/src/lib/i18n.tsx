"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "ru" | "uz";

const dict = {
  ru: {
    siteName: "Fair Bazar",
    siteTagline: "Мониторинг справедливых цен на биржевые товары",
    topbar: "Независимый аналитический сервис",
    demo: "Демо-данные",
    navHome: "Главная",
    navMethod: "Как это работает",
    navRegulator: "Для регулятора",
    heroTitle: "Цена честная?",
    heroWeek: "Неделя с",
    heroLead:
      "Мы сравниваем цену на товарной бирже с тем, какой она должна быть по мировым ценам, курсу, доставке и сезону. Всё, что сверх этого, — необъяснённая часть цены.",
    green: "Цена честная",
    yellow: "Присматриваемся",
    red: "Цена завышена",
    greenShort: "Норма",
    yellowShort: "Внимание",
    redShort: "Завышена",
    of100: (n: number) => `Из каждых 100 сумов цены ${n} — непонятно за что`,
    of100zero: "Цена полностью объясняется рынком",
    more: "Подробнее",
    nowPrice: "Сейчас",
    normUpTo: "норма до",
    perTon: "за тонну",
    mln: "млн",
    sum: "сум",
    verdictRed: (p: string) => `${p} дороже нормы`,
    verdictYellow: (p: string) => `${p} чуть дороже нормы`,
    verdictGreen: (p: string) => `${p} по честной цене`,
    priceSplit: "Из чего состоит цена",
    splitOk: "объясняется рынком",
    splitExtra: "непонятно за что",
    chartTitle: "Цена на бирже и нормальная цена",
    chartPrice: "Цена на бирже",
    chartNorm: "Нормальная цена",
    chartNote: "Зелёная полоса — диапазон, который объясняют мировые цены, курс, доставка и сезон.",
    why: "Почему",
    whyAi: "Объяснение подготовил ИИ, проверил код: ссылки и даты сверены с источниками.",
    whyAuto: "Автоматический расчёт по данным, без ИИ: новости ещё не проверялись.",
    checked: "Что мы проверили",
    explains: "объясняет",
    notExplains: "не объясняет",
    family: "Ваша семья переплатила",
    familyNote: "за месяц — примерная оценка для средней семьи",
    familyNone: "Переплаты нет",
    whatToDo: "Что можно сделать",
    subscribe: "Подписаться в Telegram",
    complain: "Пожаловаться",
    history: "Последние недели",
    week: "Неделя",
    price: "Цена",
    norm: "Норма",
    status: "Статус",
    disclaimer:
      "Наш расчёт не доказывает нарушение. Он показывает, какую часть цены не объясняют внешние причины. Решение о проверке принимает регулятор.",
    complaintTitle: "Обращение в Комитет по конкуренции",
    complaintLead: "Мы подготовили текст. Отправляете вы сами — через портал обращений или по почте.",
    copy: "Скопировать текст",
    copied: "Скопировано",
    close: "Закрыть",
    subscribeTitle: "Telegram-бот",
    subscribeText:
      "Раз в неделю бот присылает светофор по газу, бензину и муке и отвечает на вопрос «почему подорожало?». Бот сейчас в разработке.",
    footerSources: "Источники данных: товарная биржа uzex.uz, ЦБ Республики Узбекистан, EIA, Всемирный банк.",
    footerDemo: "Хакатон-версия. Цифры на сайте — демонстрационные, пока не подключён API.",
    regTitle: "Кабинет регулятора",
    regLead: "Закрытый раздел: продавцы, доли рынка, флаги и карточки дел. Публично продавцы не называются.",
    password: "Пароль",
    enter: "Войти",
    wrongPassword: "Неверный пароль",
    demoPassword: "Для демо: пароль demo",
    logout: "Выйти",
    sellers: "Продавцы за 28 дней",
    seller: "Продавец",
    offered: "Выставлено, т",
    share: "Доля",
    flags: "Флаги",
    noFlags: "Флагов нет",
    caseCard: "Карточка дела",
    sources: "Источники",
    indexWord: "Необъяснённая часть",
    anomaly: "Странность поведения",
    probExit: "Риск выйти за норму через неделю",
    flagNames: {
      крупный_продавец: "Крупный продавец",
      синхронный_рост: "Синхронный рост",
      не_выставил: "Не выставил товар",
      нереальная_цена: "Нереальная цена",
    } as Record<string, string>,
    tmTitle: "Как мы заметили бы накрутку газа в 2025 году",
    tmLead: "Передвигайте ползунок по неделям или нажмите «Запуск» — и смотрите, как менялась цена на газ и когда Fair Bazar поднял бы тревогу.",
    tmSlider: "Неделя",
    tmPlay: "Запуск",
    tmPause: "Пауза",
    tmPriceNow: "Цена на бирже",
    tmNormNow: "Нормальная цена",
    tmNormUpTo: "до",
    tmSignal: "Сигнал Fair Bazar",
    tmRegulator: "Потолок регулятора",
    tmGreen: "Всё в порядке",
    tmYellow: "Присматриваемся",
    tmRed: "Цена завышена",
    tmChartLabel: "График цены на газ по неделям",
    tmReached: (date: string, weeks: number | null) =>
      weeks && weeks > 0
        ? `Fair Bazar заметил бы это ${date} — за ${weeks} ${weeks === 1 ? "неделю" : weeks < 5 ? "недели" : "недель"} до действий регулятора`
        : `Fair Bazar заметил бы это ${date}`,
    tmNotYet: "Пока всё спокойно. Ползунок ещё не дошёл до первого сигнала.",
    calcTitle: "Сколько переплатила моя семья",
    calcPerMonth: "в месяц",
    calcNone: "Сейчас переплаты нет — цена в норме",
    calcPropane: "Баллонов газа в месяц",
    calcAi92: "Литров бензина в месяц",
    calcFlour: "Кг муки (и хлеба) в месяц",
    calcNotePropane: "баллон ≈ 21 кг; до магазина доходит от половины до всей наценки — оценка",
    calcNoteAi92: "1 литр ≈ 0,745 кг; до заправки доходит от половины до всей наценки — оценка",
    calcNoteFlour: "до магазина доходит от половины до всей наценки — оценка",
    askTitle: "Спросить ИИ",
    askLead: "Задайте вопрос простыми словами — ИИ ответит по нашим данным.",
    askPlaceholder: "Например: почему так дорого?",
    askSend: "Спросить",
    askSending: "Думаю…",
    askEmpty: "Напишите вопрос",
    askTooLong: "Слишком длинный вопрос (не больше 500 знаков)",
    askError: "Не получилось получить ответ. Попробуйте ещё раз чуть позже.",
    askPresets: ["Почему так дорого?", "Это надолго?", "Что мне делать?"],
    askBadgeLlm: "Ответ ИИ",
    askBadgeAuto: "Автоматический ответ",
    askSources: "Источники",
    methodTitle: "Как это работает",
    methodLead: "Четыре шага от биржевой сделки до понятного вердикта.",
    steps: [
      ["Собираем данные", "Каждый день — цены и сделки товарной биржи, курсы ЦБ, мировые цены на газ, бензин и пшеницу."],
      ["Считаем нормальную цену", "Модель объясняет цену только внешними причинами: мировая цена, курс, доставка, налоги, сезон."],
      ["Ищем странности", "Смотрим, не уменьшили ли продавцы объём, не подняли ли цену одновременно, не завысили ли старт."],
      ["Объясняем", "ИИ ищет в новостях честную причину роста. Код проверяет ссылки и даты. Итог — светофор и пара простых фраз."],
    ] as [string, string][],
    rulesTitle: "Три правила",
    rules: [
      "Нормальная цена не смотрит на прошлые цены биржи — иначе она подстроится под манипуляцию.",
      "Модель учится только на «чистых» неделях: периоды манипуляций и потолков цены исключены.",
      "ИИ предлагает, код решает: ссылка, которой не было в поиске, или причина после скачка отбрасываются.",
    ],
    caseTitle: "Пример: пропан, зима 2025–2026",
    caseText:
      "Цена выросла с 7,2 млн сум/т (28.11.2025) до 9,04 млн (09.01.2026), хотя мировые цены и курс почти не менялись. Потолок цены ввели 12 января — после него цена вернулась к 7,67 млн. Такой рост мы видим сразу, а не через месяцы.",
  },
  uz: {
    siteName: "Fair Bazar",
    siteTagline: "Birja tovarlari adolatli narxlari monitoringi",
    topbar: "Mustaqil tahliliy xizmat",
    demo: "Demo ma’lumotlar",
    navHome: "Bosh sahifa",
    navMethod: "Qanday ishlaydi",
    navRegulator: "Regulyator uchun",
    heroTitle: "Narx adolatlimi?",
    heroWeek: "Hafta boshi",
    heroLead:
      "Biz tovar birjasidagi narxni jahon narxlari, kurs, yetkazib berish va mavsumga ko‘ra qanday bo‘lishi kerakligi bilan solishtiramiz. Undan ortig‘i — izohlanmagan qism.",
    green: "Narx adolatli",
    yellow: "Kuzatilmoqda",
    red: "Narx oshirilgan",
    greenShort: "Me’yor",
    yellowShort: "Diqqat",
    redShort: "Oshirilgan",
    of100: (n: number) => `Narxning har 100 so‘midan ${n} so‘mi — nima uchunligi noma’lum`,
    of100zero: "Narx to‘liq bozor bilan izohlanadi",
    more: "Batafsil",
    nowPrice: "Hozir",
    normUpTo: "me’yor",
    perTon: "tonnasi",
    mln: "mln",
    sum: "so‘m",
    verdictRed: (p: string) => `${p} me’yordan qimmat`,
    verdictYellow: (p: string) => `${p} me’yordan biroz qimmat`,
    verdictGreen: (p: string) => `${p} adolatli narxda`,
    priceSplit: "Narx nimadan iborat",
    splitOk: "bozor bilan izohlanadi",
    splitExtra: "nima uchunligi noma’lum",
    chartTitle: "Birja narxi va me’yoriy narx",
    chartPrice: "Birja narxi",
    chartNorm: "Me’yoriy narx",
    chartNote: "Yashil polosa — jahon narxlari, kurs, yetkazib berish va mavsum izohlaydigan oraliq.",
    why: "Nega",
    whyAi: "Izohni sun’iy intellekt tayyorladi, kod tekshirdi: havolalar va sanalar manbalar bilan solishtirildi.",
    whyAuto: "Ma’lumotlar bo‘yicha avtomatik hisob, sun’iy intellektsiz: yangiliklar hali tekshirilmagan.",
    checked: "Nimalarni tekshirdik",
    explains: "izohlaydi",
    notExplains: "izohlamaydi",
    family: "Oilangiz ortiqcha to‘ladi",
    familyNote: "bir oyda — o‘rtacha oila uchun taxminiy baho",
    familyNone: "Ortiqcha to‘lov yo‘q",
    whatToDo: "Nima qilish mumkin",
    subscribe: "Telegram’da obuna bo‘lish",
    complain: "Shikoyat qilish",
    history: "So‘nggi haftalar",
    week: "Hafta",
    price: "Narx",
    norm: "Me’yor",
    status: "Holat",
    disclaimer:
      "Hisobimiz qoidabuzarlikni isbotlamaydi. U narxning qaysi qismini tashqi sabablar izohlamasligini ko‘rsatadi. Tekshiruv haqida qarorni regulyator qabul qiladi.",
    complaintTitle: "Raqobat qo‘mitasiga murojaat",
    complaintLead: "Matnni tayyorladik. Uni o‘zingiz yuborasiz — murojaatlar portali yoki pochta orqali.",
    copy: "Matnni nusxalash",
    copied: "Nusxalandi",
    close: "Yopish",
    subscribeTitle: "Telegram-bot",
    subscribeText:
      "Bot haftada bir marta gaz, benzin va un bo‘yicha svetoforni yuboradi va «nega qimmatladi?» savoliga javob beradi. Bot hozir ishlab chiqilmoqda.",
    footerSources: "Ma’lumot manbalari: uzex.uz tovar birjasi, O‘zbekiston Respublikasi Markaziy banki, EIA, Jahon banki.",
    footerDemo: "Xakaton versiyasi. Saytdagi raqamlar API ulanmaguncha namoyish uchun.",
    regTitle: "Regulyator kabineti",
    regLead: "Yopiq bo‘lim: sotuvchilar, bozor ulushlari, belgilar va ish kartochkalari. Ommaga sotuvchilar nomi ko‘rsatilmaydi.",
    password: "Parol",
    enter: "Kirish",
    wrongPassword: "Parol noto‘g‘ri",
    demoPassword: "Demo uchun: parol demo",
    logout: "Chiqish",
    sellers: "28 kunlik sotuvchilar",
    seller: "Sotuvchi",
    offered: "Chiqarilgan, t",
    share: "Ulush",
    flags: "Belgilar",
    noFlags: "Belgilar yo‘q",
    caseCard: "Ish kartochkasi",
    sources: "Manbalar",
    indexWord: "Izohlanmagan qism",
    anomaly: "Xulq-atvor g‘alatiligi",
    probExit: "Bir haftada me’yordan chiqish xavfi",
    flagNames: {
      крупный_продавец: "Yirik sotuvchi",
      синхронный_рост: "Bir vaqtda oshirish",
      не_выставил: "Tovar chiqarmagan",
      нереальная_цена: "Real bo‘lmagan narx",
    } as Record<string, string>,
    tmTitle: "2025-yilda gaz narxidagi “shishirish”ni qanday payqagan bo‘lardik",
    tmLead: "Sirpanchani haftalar bo‘ylab suring yoki «Boshlash» tugmasini bosing — gaz narxi qanday o‘zgargani va Fair Bazar qachon ogohlantirishini ko‘ring.",
    tmSlider: "Hafta",
    tmPlay: "Boshlash",
    tmPause: "To‘xtatish",
    tmPriceNow: "Birjadagi narx",
    tmNormNow: "Me’yoriy narx",
    tmNormUpTo: "gacha",
    tmSignal: "Fair Bazar signali",
    tmRegulator: "Regulyator shifti",
    tmGreen: "Hammasi joyida",
    tmYellow: "Kuzatilmoqda",
    tmRed: "Narx oshirilgan",
    tmChartLabel: "Gaz narxining haftalik grafigi",
    tmReached: (date: string, weeks: number | null) =>
      weeks && weeks > 0
        ? `Fair Bazar buni ${date} payqagan bo‘lardi — regulyator choralaridan ${weeks} hafta oldin`
        : `Fair Bazar buni ${date} payqagan bo‘lardi`,
    tmNotYet: "Hozircha tinch. Sirpancha hali birinchi signalgacha yetmadi.",
    calcTitle: "Oilam qancha ortiqcha to‘ladi",
    calcPerMonth: "bir oyda",
    calcNone: "Hozir ortiqcha to‘lov yo‘q — narx me’yorda",
    calcPropane: "Oyiga gaz ballonlari soni",
    calcAi92: "Oyiga benzin (litr)",
    calcFlour: "Oyiga un va non (kg)",
    calcNotePropane: "ballon ≈ 21 kg; do‘konga ustamaning yarmidan to‘liqigacha yetib boradi — taxminiy baho",
    calcNoteAi92: "1 litr ≈ 0,745 kg; shoxobchaga ustamaning yarmidan to‘liqigacha yetib boradi — taxminiy baho",
    calcNoteFlour: "do‘konga ustamaning yarmidan to‘liqigacha yetib boradi — taxminiy baho",
    askTitle: "Sun’iy intellektdan so‘rang",
    askLead: "Savolni oddiy so‘zlar bilan yozing — sun’iy intellekt bizning ma’lumotlar asosida javob beradi.",
    askPlaceholder: "Masalan: nega bunchalik qimmat?",
    askSend: "So‘rash",
    askSending: "O‘ylayapman…",
    askEmpty: "Savol yozing",
    askTooLong: "Savol juda uzun (500 belgidan oshmasin)",
    askError: "Javob olib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.",
    askPresets: ["Nega bunchalik qimmat?", "Bu uzoq davom etadimi?", "Men nima qilishim kerak?"],
    askBadgeLlm: "SI javobi",
    askBadgeAuto: "Avtomatik javob",
    askSources: "Manbalar",
    methodTitle: "Qanday ishlaydi",
    methodLead: "Birja bitimidan tushunarli xulosagacha to‘rt qadam.",
    steps: [
      ["Ma’lumot yig‘amiz", "Har kuni — tovar birjasi narxlari va bitimlari, Markaziy bank kurslari, gaz, benzin va bug‘doyning jahon narxlari."],
      ["Me’yoriy narxni hisoblaymiz", "Model narxni faqat tashqi sabablar bilan izohlaydi: jahon narxi, kurs, yetkazib berish, soliqlar, mavsum."],
      ["G‘alatiliklarni qidiramiz", "Sotuvchilar hajmni kamaytirdimi, narxni bir vaqtda oshirdimi, boshlang‘ich narxni oshirib yubordimi — tekshiramiz."],
      ["Tushuntiramiz", "Sun’iy intellekt yangiliklardan asosli sabab qidiradi. Kod havolalar va sanalarni tekshiradi. Natija — svetofor va bir-ikki oddiy jumla."],
    ] as [string, string][],
    rulesTitle: "Uchta qoida",
    rules: [
      "Me’yoriy narx birjaning o‘tgan narxlariga qaramaydi — aks holda manipulyatsiyaga moslashib qoladi.",
      "Model faqat «toza» haftalarda o‘rganadi: manipulyatsiya va narx shifti davrlari chiqarib tashlangan.",
      "Sun’iy intellekt taklif qiladi, kod hal qiladi: qidiruvda bo‘lmagan havola yoki sakrashdan keyingi sabab rad etiladi.",
    ],
    caseTitle: "Misol: propan, 2025–2026 yil qishi",
    caseText:
      "Narx 7,2 mln so‘m/t (28.11.2025) dan 9,04 mln gacha (09.01.2026) oshdi, holbuki jahon narxlari va kurs deyarli o‘zgarmadi. Narx shifti 12-yanvarda joriy etildi — shundan so‘ng narx 7,67 mln ga qaytdi. Bizning indeks bunday o‘sishni oylar o‘tib emas, darhol ko‘rsatadi.",
  },
};

export type Dict = (typeof dict)["ru"];

const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: Dict }>({
  lang: "ru",
  setLang: () => {},
  t: dict.ru,
});

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ru");

  useEffect(() => {
    const saved = localStorage.getItem("lang");
    if (saved === "ru" || saved === "uz") setLangState(saved);
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("lang", l);
    document.documentElement.lang = l;
  };

  return <LangContext.Provider value={{ lang, setLang, t: dict[lang] as Dict }}>{children}</LangContext.Provider>;
}

export function useLang() {
  return useContext(LangContext);
}

/** 11600000 -> "11,6 млн" */
export function fmtMln(value: number, t: Dict, digits = 1) {
  return `${(value / 1_000_000).toFixed(digits).replace(".", ",")} ${t.mln}`;
}

export function fmtSum(value: number, lang: Lang) {
  void lang; // в обоих языках разряды отделяются пробелом
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function fmtDate(iso: string, lang: Lang) {
  // Свои названия месяцев: uz-UZ в браузерах форматируется непредсказуемо («2026 M11 23»).
  const months = {
    ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
    uz: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"],
  };
  const [y, m, d] = iso.split("-").map(Number);
  return lang === "ru" ? `${d} ${months.ru[m - 1]} ${y} г.` : `${y}-yil ${d}-${months.uz[m - 1]}`;
}

export function fmtShortDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y.slice(2)}`;
}
