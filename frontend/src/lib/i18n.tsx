"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "ru" | "uz";

const dict = {
  ru: {
    siteName: "Fair Bazar",
    siteTagline: "Мониторинг справедливых цен на биржевые товары",
    topbar: "Независимый аналитический сервис",
    snapshotFrom: "Данные обновлены",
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
    checked: "Что мы проверили",
    explains: "объясняет",
    notExplains: "не объясняет",
    family: "Переплата средней семьи",
    familyNote: "за месяц — примерная оценка для средней семьи",
    whatToDo: "Что можно сделать",
    complain: "Пожаловаться",
    history: "Последние недели",
    week: "Неделя",
    price: "Цена",
    norm: "Норма",
    status: "Статус",
    disclaimer:
      "Индекс не доказывает нарушение. Он показывает, какую часть цены не объясняют внешние причины. Решение о проверке принимает регулятор.",
    complaintTitle: "Обращение в Комитет по конкуренции",
    complaintLead: "Мы подготовили текст. Отправляете вы сами — через портал обращений или по почте.",
    copy: "Скопировать текст",
    copied: "Скопировано",
    close: "Закрыть",
    shareLink: "Скопировать ссылку",
    linkCopied: "Ссылка скопирована",
    actionsNote: "Обращение отправляете вы сами — через портал обращений Комитета или по почте.",
    footerSources: "Источники данных: товарная биржа uzex.uz, ЦБ Республики Узбекистан, EIA, Всемирный банк.",
    footerDemo: "Хакатон-версия. Цифры — реальные котировки биржи и расчёт модели Fair Bazar.",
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
    whyAuto: "Автоматический расчёт по данным биржи, ЦБ и мировым ценам. Новости проверяет ИИ-агент, когда цена выходит за норму.",
    tradesOn: "Торги недели с",
    noTradesSince: "Нет торгов с",
    noSellers: "Данных о продавцах пока нет: проверки включатся, когда накопится история заявок с объёмами.",
    caseCard: "Карточка дела",
    sources: "Источники",
    askTitle: "Спросить ИИ",
    askLabel: "Ваш вопрос о цене",
    askPlaceholder: (p: string) => `Например: почему ${p.toLowerCase()} дорожает?`,
    askSend: "Спросить",
    askExamples: (p: string) => [`Почему ${p.toLowerCase()} столько стоит?`, "Цена сейчас в норме?", "Что такое необъяснённая часть цены?"],
    askThinking: "ИИ читает данные недели… обычно до 30 секунд",
    askModeLlm: "Ответила локальная модель по данным биржи. Это не юридическая оценка.",
    askModeAuto: "ИИ-модель сейчас выключена — показана автоматическая сводка по данным.",
    askError: "Не удалось получить ответ. Попробуйте ещё раз.",
    askErrorOffline: "Сервер не отвечает. Проверьте, что API запущен.",
    askOffline: "«Спросить ИИ» работает, когда запущен API проекта. Сейчас сайт показывает снимок данных.",
    retry: "Повторить",
    periodLabel: "Период графика",
    periods: { "26": "6 мес", "52": "1 год", "104": "2 года" } as Record<string, string>,
    sourcesTitle: "Источники",
    noData: "Данных пока нет: API не вернул ни одного товара, а снимок пуст.",
    legendTitle: "Как читать оценку",
    legend: {
      green: "необъяснённая часть цены меньше 5%",
      yellow: "от 5 до 10%: стоит присмотреться",
      red: "10% и больше: повод для проверки регулятором",
    },
    noTradesNote: "Товар не торговался на бирже несколько недель — показаны последние торги.",
    loading: "Загружаем данные…",
    errorTitle: "Не удалось загрузить страницу",
    errorText: "Возможно, сервер данных временно недоступен. Попробуйте обновить страницу.",
    notFoundTitle: "Страница не найдена",
    notFoundText: "Такой страницы нет. Вернитесь на главную и выберите товар.",
    backHome: "На главную",
    familyNormal: "Цена в пределах нормы — переплаты нет",
    indexWord: "Необъяснённая часть",
    anomaly: "Странность поведения",
    probExit: "Риск выйти за норму через неделю",
    flagNames: {
      крупный_продавец: "Крупный продавец",
      синхронный_рост: "Синхронный рост",
      не_выставил: "Не выставил товар",
      нереальная_цена: "Нереальная цена",
    } as Record<string, string>,
    methodTitle: "Как это работает",
    methodLead: "Четыре шага от биржевой сделки до понятного вердикта.",
    steps: [
      ["Собираем данные", "Каждый день — цены и сделки товарной биржи, курсы ЦБ, мировые цены на газ, бензин и пшеницу."],
      ["Считаем нормальную цену", "Модель объясняет цену только внешними причинами: мировая цена, курс, доставка, налоги, сезон."],
      ["Ищем странности", "Смотрим, не уменьшили ли продавцы объём, не подняли ли цену одновременно, не завысили ли старт."],
      ["Объясняем", "ИИ ищет в новостях честную причину роста. Код проверяет ссылки и даты. Итог — цветная оценка и пара простых фраз."],
    ] as [string, string][],
    rulesTitle: "Три правила",
    rules: [
      "Нормальная цена не смотрит на прошлые цены биржи — иначе она подстроится под манипуляцию.",
      "Модель учится только на «чистых» неделях: периоды манипуляций и потолков цены исключены.",
      "ИИ предлагает, код решает: ссылка, которой не было в поиске, или причина после скачка отбрасываются.",
    ],
    caseTitle: "Пример: пропан, зима 2025–2026",
    caseText:
      "Цена выросла с 7,2 млн сум/т (28.11.2025) до 9,04 млн (09.01.2026), хотя мировые цены и курс почти не менялись. Потолок цены ввели 12 января — после него цена вернулась к 7,67 млн. Такой рост наш индекс показывает сразу, а не через месяцы.",
  },
  uz: {
    siteName: "Fair Bazar",
    siteTagline: "Birja tovarlari adolatli narxlari monitoringi",
    topbar: "Mustaqil tahliliy xizmat",
    snapshotFrom: "Ma’lumotlar yangilangan:",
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
    checked: "Nimalarni tekshirdik",
    explains: "izohlaydi",
    notExplains: "izohlamaydi",
    family: "O‘rtacha oilaning ortiqcha to‘lovi",
    familyNote: "bir oyda — o‘rtacha oila uchun taxminiy baho",
    whatToDo: "Nima qilish mumkin",
    complain: "Shikoyat qilish",
    history: "So‘nggi haftalar",
    week: "Hafta",
    price: "Narx",
    norm: "Me’yor",
    status: "Holat",
    disclaimer:
      "Indeks qoidabuzarlikni isbotlamaydi. U narxning qaysi qismini tashqi sabablar izohlamasligini ko‘rsatadi. Tekshiruv haqida qarorni regulyator qabul qiladi.",
    complaintTitle: "Raqobat qo‘mitasiga murojaat",
    complaintLead: "Matnni tayyorladik. Uni o‘zingiz yuborasiz — murojaatlar portali yoki pochta orqali.",
    copy: "Matnni nusxalash",
    copied: "Nusxalandi",
    close: "Yopish",
    shareLink: "Havolani nusxalash",
    linkCopied: "Havola nusxalandi",
    actionsNote: "Murojaatni o‘zingiz yuborasiz — Qo‘mitaning murojaatlar portali yoki pochta orqali.",
    footerSources: "Ma’lumot manbalari: uzex.uz tovar birjasi, O‘zbekiston Respublikasi Markaziy banki, EIA, Jahon banki.",
    footerDemo: "Xakaton versiyasi. Raqamlar — birjaning haqiqiy kotirovkalari va Fair Bazar modeli hisobi.",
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
    whyAuto: "Birja, Markaziy bank va jahon narxlari ma’lumotlari asosida avtomatik hisob. Narx me’yordan chiqsa, yangiliklarni sun’iy intellekt agenti tekshiradi.",
    tradesOn: "Savdolar haftasi:",
    noTradesSince: "Savdo bo‘lmagan, oxirgisi:",
    noSellers: "Sotuvchilar haqida hozircha ma’lumot yo‘q: hajmli arizalar tarixi to‘plangach, tekshiruvlar yoqiladi.",
    caseCard: "Ish kartochkasi",
    sources: "Manbalar",
    askTitle: "Sun’iy intellektdan so‘rash",
    askLabel: "Narx haqida savolingiz",
    askPlaceholder: (p: string) => `Masalan: ${p.toLowerCase()} nega qimmatlashmoqda?`,
    askSend: "So‘rash",
    askExamples: (p: string) => [`${p} narxi nega bunday?`, "Narx hozir me’yordami?", "Narxning izohlanmagan qismi nima?"],
    askThinking: "Sun’iy intellekt hafta ma’lumotlarini o‘qimoqda… odatda 30 soniyagacha",
    askModeLlm: "Birja ma’lumotlari bo‘yicha lokal model javob berdi. Bu yuridik baho emas.",
    askModeAuto: "Sun’iy intellekt modeli hozir o‘chiq — ma’lumotlar bo‘yicha avtomatik xulosa ko‘rsatildi.",
    askError: "Javob olib bo‘lmadi. Qayta urinib ko‘ring.",
    askErrorOffline: "Server javob bermayapti. API ishga tushirilganini tekshiring.",
    askOffline: "«Sun’iy intellektdan so‘rash» loyiha API ishlaganda ishlaydi. Hozir sayt ma’lumotlar nusxasini ko‘rsatmoqda.",
    retry: "Qayta urinish",
    periodLabel: "Grafik davri",
    periods: { "26": "6 oy", "52": "1 yil", "104": "2 yil" } as Record<string, string>,
    sourcesTitle: "Manbalar",
    noData: "Hozircha ma’lumot yo‘q: API birorta tovar qaytarmadi, nusxa esa bo‘sh.",
    legendTitle: "Bahoni qanday o‘qish kerak",
    legend: {
      green: "narxning izohlanmagan qismi 5% dan kam",
      yellow: "5% dan 10% gacha: e’tibor berish kerak",
      red: "10% va undan ko‘p: regulyator tekshiruvi uchun asos",
    },
    noTradesNote: "Tovar bir necha hafta birjada sotilmadi — oxirgi savdolar ko‘rsatilgan.",
    loading: "Ma’lumotlar yuklanmoqda…",
    errorTitle: "Sahifani yuklab bo‘lmadi",
    errorText: "Ma’lumotlar serveri vaqtincha ishlamayotgan bo‘lishi mumkin. Sahifani yangilang.",
    notFoundTitle: "Sahifa topilmadi",
    notFoundText: "Bunday sahifa yo‘q. Bosh sahifaga qaytib, tovarni tanlang.",
    backHome: "Bosh sahifaga",
    familyNormal: "Narx me’yor doirasida — ortiqcha to‘lov yo‘q",
    indexWord: "Izohlanmagan qism",
    anomaly: "Xulq-atvor g‘alatiligi",
    probExit: "Bir haftada me’yordan chiqish xavfi",
    flagNames: {
      крупный_продавец: "Yirik sotuvchi",
      синхронный_рост: "Bir vaqtda oshirish",
      не_выставил: "Tovar chiqarmagan",
      нереальная_цена: "Real bo‘lmagan narx",
    } as Record<string, string>,
    methodTitle: "Qanday ishlaydi",
    methodLead: "Birja bitimidan tushunarli xulosagacha to‘rt qadam.",
    steps: [
      ["Ma’lumot yig‘amiz", "Har kuni — tovar birjasi narxlari va bitimlari, Markaziy bank kurslari, gaz, benzin va bug‘doyning jahon narxlari."],
      ["Me’yoriy narxni hisoblaymiz", "Model narxni faqat tashqi sabablar bilan izohlaydi: jahon narxi, kurs, yetkazib berish, soliqlar, mavsum."],
      ["G‘alatiliklarni qidiramiz", "Sotuvchilar hajmni kamaytirdimi, narxni bir vaqtda oshirdimi, boshlang‘ich narxni oshirib yubordimi — tekshiramiz."],
      ["Tushuntiramiz", "Sun’iy intellekt yangiliklardan asosli sabab qidiradi. Kod havolalar va sanalarni tekshiradi. Natija — rangli baho va bir-ikki oddiy jumla."],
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
