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
    investigate: "Проверить причины с ИИ",
    investigating: "ИИ ищет причины в новостях и проверяет даты… обычно до минуты",
    investigateTimeout: "ИИ отвечает дольше обычного. Попробуйте обновить страницу чуть позже.",
    investigateFailed: "Не удалось получить разбор ИИ",
    investigateRetry: "Повторить",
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
    flagsHelpTitle: "Что значат флаги",
    flagHelp: {
      крупный_продавец: "Продавец с долей 35% и больше выставил товар дороже сделок на 15% и больше",
      синхронный_рост: "В один день цену подняли половина продавцов и больше",
      не_выставил: "Продавец, обязанный продавать, 7 дней не выставлял товар",
      нереальная_цена: "Обязанный продавец выставил больше половины объёма дороже всех сделок",
    } as Record<string, string>,
    flagsHelpNote: "Флаг — сигнал проверить, а не доказательство нарушения.",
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
    navHome: "Boş sahifa",
    navMethod: "Qanday işlaydi",
    navRegulator: "Regulyator uçun",
    heroTitle: "Narx adolatlimi?",
    heroWeek: "Hafta boşi",
    heroLead:
      "Biz tovar birjasidagi narxni jahon narxlari, kurs, yetkazib beriş va mavsumga köra qanday bölişi kerakligi bilan soliştiramiz. Undan ortiği — izohlanmagan qism.",
    green: "Narx adolatli",
    yellow: "Kuzatilmoqda",
    red: "Narx oşirilgan",
    greenShort: "Me’yor",
    yellowShort: "Diqqat",
    redShort: "Oşirilgan",
    of100: (n: number) => `Narxning har 100 sömidan ${n} sömi — nima uçunligi noma’lum`,
    of100zero: "Narx töliq bozor bilan izohlanadi",
    more: "Batafsil",
    nowPrice: "Hozir",
    normUpTo: "me’yor",
    perTon: "tonnasi",
    mln: "mln",
    sum: "söm",
    verdictRed: (p: string) => `${p} me’yordan qimmat`,
    verdictYellow: (p: string) => `${p} me’yordan biroz qimmat`,
    verdictGreen: (p: string) => `${p} adolatli narxda`,
    priceSplit: "Narx nimadan iborat",
    splitOk: "bozor bilan izohlanadi",
    splitExtra: "nima uçunligi noma’lum",
    chartTitle: "Birja narxi va me’yoriy narx",
    chartPrice: "Birja narxi",
    chartNorm: "Me’yoriy narx",
    chartNote: "Yaşil polosa — jahon narxlari, kurs, yetkazib beriş va mavsum izohlaydigan oraliq.",
    why: "Nega",
    whyAi: "Izohni sun’iy intellekt tayyorladi, kod tekşirdi: havolalar va sanalar manbalar bilan soliştirildi.",
    checked: "Nimalarni tekşirdik",
    explains: "izohlaydi",
    notExplains: "izohlamaydi",
    family: "Örtaça oilaning ortiqça tölovi",
    familyNote: "bir oyda — örtaça oila uçun taxminiy baho",
    whatToDo: "Nima qiliş mumkin",
    complain: "Şikoyat qiliş",
    history: "Sönggi haftalar",
    week: "Hafta",
    price: "Narx",
    norm: "Me’yor",
    status: "Holat",
    disclaimer:
      "Indeks qoidabuzarlikni isbotlamaydi. U narxning qaysi qismini taşqi sabablar izohlamasligini körsatadi. Tekşiruv haqida qarorni regulyator qabul qiladi.",
    complaintTitle: "Raqobat qömitasiga murojaat",
    complaintLead: "Matnni tayyorladik. Uni özingiz yuborasiz — murojaatlar portali yoki poçta orqali.",
    copy: "Matnni nusxalaş",
    copied: "Nusxalandi",
    close: "Yopiş",
    shareLink: "Havolani nusxalaş",
    linkCopied: "Havola nusxalandi",
    actionsNote: "Murojaatni özingiz yuborasiz — Qömitaning murojaatlar portali yoki poçta orqali.",
    footerSources: "Ma’lumot manbalari: uzex.uz tovar birjasi, Özbekiston Respublikasi Markaziy banki, EIA, Jahon banki.",
    footerDemo: "Xakaton versiyasi. Raqamlar — birjaning haqiqiy kotirovkalari va Fair Bazar modeli hisobi.",
    regTitle: "Regulyator kabineti",
    regLead: "Yopiq bölim: sotuvçilar, bozor uluşlari, belgilar va iş kartoçkalari. Ommaga sotuvçilar nomi körsatilmaydi.",
    password: "Parol",
    enter: "Kiriş",
    wrongPassword: "Parol notöğri",
    demoPassword: "Demo uçun: parol demo",
    logout: "Çiqiş",
    sellers: "28 kunlik sotuvçilar",
    seller: "Sotuvçi",
    offered: "Çiqarilgan, t",
    share: "Uluş",
    flags: "Belgilar",
    noFlags: "Belgilar yöq",
    investigate: "Sabablarni sun’iy intellekt bilan tekşirish",
    investigating: "Sun’iy intellekt yangiliklardan sabablarni izlayapti va sanalarni tekşirmoqda… odatda bir daqiqagaça",
    investigateTimeout: "Sun’iy intellekt odatdagidan uzoqroq işlamoqda. Sahifani birozdan keyin yangilang.",
    investigateFailed: "Sun’iy intellekt tahlilini olib bölmadi",
    investigateRetry: "Qayta urinib körish",
    whyAuto: "Birja, Markaziy bank va jahon narxlari ma’lumotlari asosida avtomatik hisob. Narx me’yordan çiqsa, yangiliklarni sun’iy intellekt agenti tekşiradi.",
    tradesOn: "Savdolar haftasi:",
    noTradesSince: "Savdo bölmagan, oxirgisi:",
    noSellers: "Sotuvçilar haqida hozirça ma’lumot yöq: hajmli arizalar tarixi töplangaç, tekşiruvlar yoqiladi.",
    caseCard: "Iş kartoçkasi",
    sources: "Manbalar",
    askTitle: "Sun’iy intellektdan söraş",
    askLabel: "Narx haqida savolingiz",
    askPlaceholder: (p: string) => `Masalan: ${p.toLowerCase()} nega qimmatlaşmoqda?`,
    askSend: "Söraş",
    askExamples: (p: string) => [`${p} narxi nega bunday?`, "Narx hozir me’yordami?", "Narxning izohlanmagan qismi nima?"],
    askThinking: "Sun’iy intellekt hafta ma’lumotlarini öqimoqda… odatda 30 soniyagaça",
    askModeLlm: "Birja ma’lumotlari böyiça lokal model javob berdi. Bu yuridik baho emas.",
    askModeAuto: "Sun’iy intellekt modeli hozir öçiq — ma’lumotlar böyiça avtomatik xulosa körsatildi.",
    askError: "Javob olib bölmadi. Qayta urinib köring.",
    askErrorOffline: "Server javob bermayapti. API işga tuşirilganini tekşiring.",
    askOffline: "«Sun’iy intellektdan söraş» loyiha API işlaganda işlaydi. Hozir sayt ma’lumotlar nusxasini körsatmoqda.",
    retry: "Qayta uriniş",
    periodLabel: "Grafik davri",
    periods: { "26": "6 oy", "52": "1 yil", "104": "2 yil" } as Record<string, string>,
    sourcesTitle: "Manbalar",
    noData: "Hozirça ma’lumot yöq: API birorta tovar qaytarmadi, nusxa esa böş.",
    legendTitle: "Bahoni qanday öqiş kerak",
    legend: {
      green: "narxning izohlanmagan qismi 5% dan kam",
      yellow: "5% dan 10% gaça: e’tibor beriş kerak",
      red: "10% va undan köp: regulyator tekşiruvi uçun asos",
    },
    noTradesNote: "Tovar bir neça hafta birjada sotilmadi — oxirgi savdolar körsatilgan.",
    loading: "Ma’lumotlar yuklanmoqda…",
    errorTitle: "Sahifani yuklab bölmadi",
    errorText: "Ma’lumotlar serveri vaqtinça işlamayotgan bölişi mumkin. Sahifani yangilang.",
    notFoundTitle: "Sahifa topilmadi",
    notFoundText: "Bunday sahifa yöq. Boş sahifaga qaytib, tovarni tanlang.",
    backHome: "Boş sahifaga",
    familyNormal: "Narx me’yor doirasida — ortiqça tölov yöq",
    indexWord: "Izohlanmagan qism",
    anomaly: "Xulq-atvor ğalatiligi",
    probExit: "Bir haftada me’yordan çiqiş xavfi",
    flagNames: {
      крупный_продавец: "Yirik sotuvçi",
      синхронный_рост: "Bir vaqtda oşiriş",
      не_выставил: "Tovar çiqarmagan",
      нереальная_цена: "Real bölmagan narx",
    } as Record<string, string>,
    flagsHelpTitle: "Belgilar nimani bildiradi",
    flagHelp: {
      крупный_продавец: "Ulushi 35% va undan köp sotuvçi tovarni bitimlardan 15% va undan qimmatroq çiqargan",
      синхронный_рост: "Bir kunda sotuvçilarning yarmi va undan köpi narxni oşirgan",
      не_выставил: "Sotişga majbur sotuvçi 7 kun davomida tovar çiqarmagan",
      нереальная_цена: "Majbur sotuvçi hajmning yarmidan köpini barça bitimlardan qimmat çiqargan",
    } as Record<string, string>,
    flagsHelpNote: "Belgi — tekşiriş uçun signal, qoidabuzarlik isboti emas.",
    methodTitle: "Qanday işlaydi",
    methodLead: "Birja bitimidan tuşunarli xulosagaça tört qadam.",
    steps: [
      ["Ma’lumot yiğamiz", "Har kuni — tovar birjasi narxlari va bitimlari, Markaziy bank kurslari, gaz, benzin va buğdoyning jahon narxlari."],
      ["Me’yoriy narxni hisoblaymiz", "Model narxni faqat taşqi sabablar bilan izohlaydi: jahon narxi, kurs, yetkazib beriş, soliqlar, mavsum."],
      ["Ğalatiliklarni qidiramiz", "Sotuvçilar hajmni kamaytirdimi, narxni bir vaqtda oşirdimi, boşlanğiç narxni oşirib yubordimi — tekşiramiz."],
      ["Tuşuntiramiz", "Sun’iy intellekt yangiliklardan asosli sabab qidiradi. Kod havolalar va sanalarni tekşiradi. Natija — rangli baho va bir-ikki oddiy jumla."],
    ] as [string, string][],
    rulesTitle: "Uçta qoida",
    rules: [
      "Me’yoriy narx birjaning ötgan narxlariga qaramaydi — aks holda manipulyatsiyaga moslaşib qoladi.",
      "Model faqat «toza» haftalarda örganadi: manipulyatsiya va narx şifti davrlari çiqarib taşlangan.",
      "Sun’iy intellekt taklif qiladi, kod hal qiladi: qidiruvda bölmagan havola yoki sakraşdan keyingi sabab rad etiladi.",
    ],
    caseTitle: "Misol: propan, 2025–2026 yil qişi",
    caseText:
      "Narx 7,2 mln söm/t (28.11.2025) dan 9,04 mln gaça (09.01.2026) oşdi, holbuki jahon narxlari va kurs deyarli özgarmadi. Narx şifti 12-yanvarda joriy etildi — şundan söng narx 7,67 mln ga qaytdi. Bizning indeks bunday ösişni oylar ötib emas, darhol körsatadi.",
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
