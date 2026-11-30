const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";

/** "01" → "٠١" (Arabic copy uses Arabic-Indic digits, plan 1.10). */
export const toArabicDigits = (input: string | number): string =>
  String(input).replace(/\d/g, (d) => ARABIC_INDIC[Number(d)] ?? d);

/** "٠١٠ ١٢٣٤" → "010 1234" (user input may be typed with Arabic-Indic digits). */
export const normalizeDigits = (input: string): string =>
  input.replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC.indexOf(d)));
