import type { AdminLocale } from ".";

const labels: Record<string, [string, string]> = {
  title: ["Title", "العنوان"], titleLines: ["Title", "العنوان"], h2: ["Heading", "العنوان الرئيسي"], eyebrow: ["Section label", "اسم القسم"],
  body: ["Body", "النص"], text: ["Text", "النص"], sub: ["Supporting text", "النص التوضيحي"], lead: ["Introduction", "المقدمة"], intro: ["Introduction", "المقدمة"],
  label: ["Label", "التسمية"], name: ["Name", "الاسم"], note: ["Note", "ملاحظة"], caption: ["Caption", "وصف الصورة"],
  items: ["Item", "العنصر"], lines: ["Headline line", "سطر العنوان"], columns: ["Column", "العمود"], headers: ["Heading", "عنوان العمود"],
  principles: ["Principle", "المبدأ"], quote: ["Quote", "الاقتباس"], cite: ["Attribution", "المصدر"],
  book: ["Booking button", "زر الحجز"], call: ["Call button", "زر الاتصال"], discover: ["Discover button", "زر اكتشف"], explore: ["Explore link", "رابط الاستكشاف"],
  allLink: ["View all link", "رابط عرض الكل"], allTab: ["All tab", "تبويب الكل"], quizLink: ["Quiz link", "رابط الاختبار"], readArticle: ["Read article", "قراءة المقال"],
  imageAlt: ["Image description", "وصف الصورة"], portraitAlt: ["Portrait description", "وصف الصورة الشخصية"], faceAlt: ["Photo description", "وصف الصورة"],
  mediaId: ["Image", "الصورة"], imageId: ["Image", "الصورة"], logoAlt: ["Logo description", "وصف الشعار"],
  markImageId: ["Brand illustration", "رسم العلامة"], portraitId: ["Portrait", "الصورة الشخصية"], faceImageId: ["Signature portrait", "صورة التوقيع"], logoId: ["Logo", "الشعار"],
  clinicDays: ["Clinic days", "أيام عمل العيادات"], cairo: ["Cairo", "القاهرة"], tanta: ["Tanta", "طنطا"], zagazig: ["Zagazig", "الزقازيق"],
  oldTitle: ["Previous approach heading", "عنوان الأسلوب السابق"], newTitle: ["Current approach heading", "عنوان الأسلوب الحالي"],
  oldItems: ["Previous approach item", "عنصر الأسلوب السابق"], newItems: ["Current approach item", "عنصر الأسلوب الحالي"],
  before: ["Before", "قبل"], after: ["After", "بعد"], foot: ["Footnote", "الحاشية"], strong: ["Emphasized text", "النص البارز"],
  k: ["Label", "التسمية"], v: ["Value", "القيمة"], coreBadge: ["Main label", "التسمية الرئيسية"],
  signName: ["Signature name", "اسم التوقيع"], signTitle: ["Signature title", "صفة التوقيع"],
  brandText: ["Brand text", "نص العلامة"], copyright: ["Copyright", "حقوق النشر"], privacy: ["Privacy link", "رابط الخصوصية"],
  disclaimer: ["Medical disclaimer", "إخلاء المسؤولية الطبية"], newsletter: ["Newsletter", "النشرة البريدية"],
  emailLabel: ["Email label", "تسمية البريد الإلكتروني"], placeholder: ["Placeholder", "النص الإرشادي"], subscribe: ["Subscribe button", "زر الاشتراك"],
  socials: ["Social links", "روابط التواصل"], whatsapp: ["WhatsApp", "واتساب"], whatsappFabLabel: ["WhatsApp button label", "تسمية زر واتساب"],
  empty: ["Empty message", "رسالة عدم وجود محتوى"], filterLabel: ["Filter label", "تسمية الفلتر"], sliderLabel: ["Slider label", "تسمية شريط المقارنة"],
  anchor: ["Section anchor", "رابط القسم"], closeLabel: ["Close label", "تسمية الإغلاق"], menuLabel: ["Menu label", "تسمية القائمة"],
};

/** Human labels replace internal JSON paths; submitted field names stay unchanged. */
export function sectionFieldLabel(path: string, locale: AdminLocale) {
  return path.split(".").map((part) => /^\d+$/.test(part)
    ? (Number(part) + 1).toLocaleString(locale === "ar" ? "ar-EG" : "en-GB")
    : labels[part]?.[locale === "ar" ? 1 : 0] ?? part.replace(/([a-z])([A-Z])/g, "$1 $2")).join(" / ");
}
