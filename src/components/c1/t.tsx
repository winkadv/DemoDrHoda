import type { ReactNode } from "react";
import type { Locale } from "@/lib/i18n/locales";
import { toArabicDigits } from "@/lib/format/digits";

export type Localized = { ar: string; en: string };

/**
 * The reference renders every string as <span class="en">...</span><span class="ar">...</span>.
 * Only the active language is emitted, inside the same wrapper span, because reference selectors
 * style those spans (plan 1.11 T1).
 */
export function makeT(locale: Locale) {
  return function t(text: Localized | undefined | null, children?: ReactNode) {
    return <span className={locale}>{children ?? text?.[locale] ?? ""}</span>;
  };
}

/** Plain localized string (attributes, alt text, JS-rendered parts without wrapper spans). */
export const pick = (text: Localized | undefined | null, locale: Locale) => text?.[locale] ?? "";

/** {name} interpolation; numbers use Arabic-Indic digits in Arabic. */
export function fill(template: string, values: Record<string, string | number>, locale: Locale) {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => {
    const v = values[k];
    if (v === undefined) return m;
    return typeof v === "number" && locale === "ar" ? toArabicDigits(v) : String(v);
  });
}
