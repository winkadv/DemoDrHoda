export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];

/** Arabic is the primary language and the final fallback (plan 3.1). */
export const DEFAULT_LOCALE: Locale = "ar";

/** Same name the reference used for localStorage, now a cookie (plan 3.1). */
export const LANG_COOKIE = "hh-lang";

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);

export const dirOf = (l: Locale): "rtl" | "ltr" => (l === "ar" ? "rtl" : "ltr");

