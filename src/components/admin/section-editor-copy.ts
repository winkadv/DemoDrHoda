import type { AdminLocale } from "@/i18n/admin";

const copy = {
  headline: ["Main headline", "العنوان الرئيسي"],
  buttons: ["Buttons & links", "الأزرار والروابط"],
  mainImage: ["Section image", "صورة القسم"],
  brandImage: ["Brand image", "صورة العلامة"],
  portrait: ["Portrait", "الصورة الشخصية"],
  facts: ["Clinic facts", "معلومات عن العيادة"],
  principles: ["Care principles", "مبادئ الرعاية"],
  signature: ["Name & signature", "الاسم والتوقيع"],
  previous: ["Previous approach", "الأسلوب السابق"],
  current: ["Our approach", "نهجنا"],
  previousPoints: ["Previous approach points", "نقاط الأسلوب السابق"],
  currentPoints: ["Our approach points", "نقاط نهجنا"],
  columnHeadings: ["Comparison headings", "عناوين المقارنة"],
  labels: ["Supporting labels", "التسميات الإضافية"],
  before: ["Before treatment", "قبل العلاج"],
  after: ["After treatment", "بعد العلاج"],
  accessibility: ["Accessibility labels", "تسميات إمكانية الوصول"],
  filterMessages: ["Article filters & messages", "تصفية المقالات والرسائل"],
  contact: ["Contact & clinic hours", "التواصل ومواعيد العيادات"],
  footerColumns: ["Footer group headings", "عناوين مجموعات التذييل"],
  navigation: ["Explore links", "روابط الاستكشاف"],
  newsletter: ["Newsletter wording", "نصوص النشرة البريدية"],
  socialLabels: ["Social network names", "أسماء شبكات التواصل"],
  legal: ["Legal information", "المعلومات القانونية"],
  other: ["Additional content", "محتوى إضافي"],
  formatting: ["Display settings", "إعدادات العرض"],
  fact: ["Clinic fact", "معلومة عن العيادة"],
  principle: ["Care principle", "مبدأ رعاية"],
  link: ["Website link", "رابط الموقع"],
  field: ["Content", "المحتوى"],
  factName: ["Fact name", "اسم المعلومة"],
  description: ["Description", "الوصف"],
  principleTitle: ["Principle title", "عنوان المبدأ"],
  linkLabel: ["Link text", "نص الرابط"],
  destination: ["Destination", "الوجهة"],
  emphasis: ["Emphasize this text", "إبراز هذا النص"],
  headlineHint: ["Keep the existing {n} lines. Their styling is preserved on the website.", "احتفظ بالأسطر الحالية وعددها {n}. سيظل تنسيقها محفوظًا على الموقع."],
  listHint: ["One entry per line. Keep {n} entries to fit the current website layout.", "كل سطر يمثل عنصرًا. احتفظ بعدد {n} عناصر لتناسب تصميم الموقع الحالي."],
  lineError: ["Keep exactly {n} lines, with no more than 4,000 characters per line.", "يجب أن يكون عدد الأسطر {n}، وألّا يتجاوز كل سطر ٤٠٠٠ حرف."],
  shared: ["Used in both languages", "مشترك بين اللغتين"],
  savedPreview: ["Website preview", "معاينة الموقع"],
  manage: ["Manage related content", "إدارة المحتوى المرتبط"],
} as const;

export type SectionCopyKey = keyof typeof copy;
export function sectionCopy(key: string, locale: AdminLocale, vars?: Record<string, string | number>) {
  const value = copy[key as SectionCopyKey]?.[locale === "ar" ? 1 : 0] ?? copy.field[locale === "ar" ? 1 : 0];
  return value.replace(/\{(\w+)\}/g, (match, name: string) => vars && name in vars ? typeof vars[name] === "number" ? vars[name].toLocaleString(locale === "ar" ? "ar-EG" : "en-GB") : String(vars[name]) : match);
}
