/**
 * Staff WhatsApp links (plan v0.6 decision 2, Phase 6b): open a chat with the PATIENT's number and a
 * prefilled message in the language the patient used on the site. Staff press send themselves.
 */
export type WaTemplates = { booking: { ar: string; en: string }; lead: { ar: string; en: string } };

export const DEFAULT_WA_TEMPLATES: WaTemplates = {
  booking: {
    en: "Hello {name},\nThis is Dr. Hoda Hatem's clinic about your booking request {ref} for {date} at {clinic} ({technique}).\nCan we confirm the time with you?",
    ar: "أهلًا {name}،\nمعاك عيادة د. هدى حاتم بخصوص طلب الحجز رقم {ref} يوم {date} في {clinic} ({technique}).\nممكن نأكد معاك الميعاد؟",
  },
  lead: {
    en: "Hello,\nThis is Dr. Hoda Hatem's clinic. You left your number on our website.\nHow can we help you?",
    ar: "أهلًا،\nمعاك عيادة د. هدى حاتم. سبت رقمك على موقعنا.\nنقدر نساعدك إزاي؟",
  },
};

/** Fills {placeholders}; unknown ones stay visible so a typo in a template is noticed. */
export const fillTemplate = (template: string, vars: Record<string, string>) => template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k]! : m));

/** wa.me link: the stored E.164 number reduced to digits; the text URL-encoded (Arabic, line breaks). */
export function staffWhatsAppUrl(e164: string, text: string): string | null {
  const digits = e164.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function readTemplates(value: unknown): WaTemplates {
  const v = (value ?? {}) as Partial<WaTemplates>;
  const pick = (k: keyof WaTemplates, l: "ar" | "en") => (typeof v[k]?.[l] === "string" && v[k]![l].trim() ? v[k]![l] : DEFAULT_WA_TEMPLATES[k][l]);
  return { booking: { ar: pick("booking", "ar"), en: pick("booking", "en") }, lead: { ar: pick("lead", "ar"), en: pick("lead", "en") } };
}
