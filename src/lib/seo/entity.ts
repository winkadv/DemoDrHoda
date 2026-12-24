import type { Locale } from "@/lib/i18n/locales";

/**
 * Canonical entity facts shared by JSON-LD and llms.txt (plan section 5.3, entity consistency).
 * AI answer engines resolve a query to an entity before citing it, so every surface uses the same
 * names, topics and places. Only facts already stated on the site belong here: no prices,
 * results or outcome claims. Qualifications come from the credential table (D-1).
 */

export const COUNTRY = "EG";

/** Topics the person and clinic are an authority on (Person/Organization `knowsAbout`). */
export const KNOWS_ABOUT: Record<Locale, string[]> = {
  en: [
    "Clinical nutrition",
    "Hospital nutrition",
    "Public health",
    "Infection control",
    "Obesity management",
    "Non-surgical weight loss",
    "Weight loss injections",
    "Non-surgical alternatives to gastric sleeve",
    "Appetite management",
    "Body contouring",
    "Weight management with chronic conditions",
  ],
  ar: [
    "التغذية العلاجية",
    "تغذية المستشفيات",
    "الصحة العامة",
    "مكافحة العدوى",
    "علاج السمنة",
    "إنقاص الوزن بدون جراحة",
    "حقن التخسيس",
    "بدائل التكميم غير الجراحية",
    "التحكم في الشهية",
    "نحت القوام",
    "إدارة الوزن مع الأمراض المزمنة",
  ],
};

/** Governorate of each clinic city, for PostalAddress.addressRegion. Keyed by clinic key. */
export const CLINIC_REGION: Record<string, Record<Locale, string>> = {
  tanta: { en: "Gharbia", ar: "الغربية" },
  zagazig: { en: "Sharqia", ar: "الشرقية" },
  cairo: { en: "Cairo", ar: "القاهرة" },
};

/** "Cairo, CMC Mall" → "Cairo"; "القاهرة، سي إم سي مول" → "القاهرة". */
export function clinicCity(name: string): string {
  return name.split(/[,،]/)[0]!.trim();
}
