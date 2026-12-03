// Узбекская латиница → новый алфавит (ş, ç, ö, ğ): sh → ş, ch → ç, o‘ → ö, g‘ → ğ.
// Тексты сайта уже написаны новым алфавитом; функция нужна для того, что приходит из API
// (объяснения и ответы ИИ, модель пишет привычной латиницей). Апостроф-тутуқ (ma’lumot) не трогаем.
const MARKS = "[‘ʻ'`´]"; // знаки после o/g в нынешней латинице (’ — это тутуқ, его оставляем)

const RULES: [RegExp, string][] = [
  [new RegExp(`O${MARKS}`, "g"), "Ö"],
  [new RegExp(`o${MARKS}`, "g"), "ö"],
  [new RegExp(`G${MARKS}`, "g"), "Ğ"],
  [new RegExp(`g${MARKS}`, "g"), "ğ"],
  [/SH/g, "Ş"],
  [/Sh/g, "Ş"],
  [/sh/g, "ş"],
  [/CH/g, "Ç"],
  [/Ch/g, "Ç"],
  [/ch/g, "ç"],
];

/**
 * Текст от ИИ — к виду остального сайта: даты 2026-11-23 → 23.11.2026, дроби 11.6 → 11,6,
 * узбекский — новым алфавитом.
 */
export function aiText(text: string, lang: "ru" | "uz"): string {
  const tidy = text
    .split(/(https?:\/\/\S+)/)
    .map((part, i) =>
      i % 2
        ? part
        : part
            // дроби — до дат и не трогая готовые даты вида 12.01.2026
            .replace(/\b\d{1,2}\.\d{2}\.\d{4}\b|(\d)\.(\d)/g, (m, a, b) => (a ? `${a},${b}` : m))
            .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, "$3.$2.$1")
            .replace(/ {2,}/g, " "),
    )
    .join("");
  return lang === "uz" ? toNewUzbek(tidy) : tidy;
}

/** Переводит узбекский текст в новый алфавит. Ссылки (http…) не трогает. */
export function toNewUzbek(text: string): string {
  return text
    .split(/(https?:\/\/\S+)/)
    .map((part, i) => (i % 2 ? part : RULES.reduce((s, [re, to]) => s.replace(re, to), part)))
    .join("");
}
