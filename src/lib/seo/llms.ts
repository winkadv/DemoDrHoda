import type { Locale } from "@/lib/i18n/locales";
import { absoluteUrl } from "@/lib/site-url";

/**
 * llms.txt and llms-full.txt (plan 4.3, llmstxt.org format), generated from the database.
 * GEO: a plain Markdown map of the entity, its services and places, with absolute URLs, so AI answer
 * engines can resolve "Dr. Hoda Hatem" / "د. هدى حاتم" and cite the right page. Facts come only from
 * published content; nothing here may be added that the pages themselves do not say.
 */
export interface LlmsTechnique { slug: string; path: string; brandName: string; name: string; tag: string; summary: string; description: string; bestSuitedFor: string; goal: string; bullets: string[] }
export interface LlmsClinic { path: string; name: string; region?: string; days: string; hours: string; address?: string; phone?: string }
export interface LlmsLink { title: string; path: string; description?: string }
export interface LlmsFaq { question: string; answer: string }
export interface LlmsProfile { name: string; url: string }
export interface LlmsLocale {
  personName: string;
  jobTitle: string;
  bio: string;
  /** "Diploma, issuer" lines. */
  qualifications?: string[];
  summary: string;
  disclaimer: string;
  techniques: LlmsTechnique[];
  clinics: LlmsClinic[];
  pages: LlmsLink[];
  faqs: LlmsFaq[];
}
export interface LlmsInput { siteUrl: string; updated: string; phones?: string[]; whatsapp?: string | null; profiles?: LlmsProfile[]; ar: LlmsLocale; en: LlmsLocale }

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const sentence = (s: string) => (/[.!?؟。]$/.test(s) ? s : `${s}.`);

export function buildLlmsTxt(i: LlmsInput, full = false): string {
  const u = (p: string) => absoluteUrl(i.siteUrl, p);
  const { en, ar } = i;
  const out: string[] = [];
  const push = (...lines: string[]) => out.push(...lines);

  push(`# ${en.personName} (${ar.personName})`, "");
  push(`> ${sentence(clean(en.summary))}`, "");
  push(
    `${sentence(clean(en.bio))} Arabic name: ${ar.personName}. ` +
      `The website is bilingual: Arabic at ${u("/ar")} (primary) and English at ${u("/en")}. Last updated ${i.updated}.`,
    "",
  );

  push("## Key facts", "");
  push(`- Person: ${en.personName} (${ar.personName})`);
  push(`- Role: ${clean(en.jobTitle).split(". ")[0]!.replace(/\.$/, "")}`);
  if (en.qualifications?.length) push(`- Qualifications: ${en.qualifications.join("; ")}`);
  push(`- Country: Egypt`);
  push(`- Clinics: ${en.clinics.map((c) => `${c.name} (${c.days}, ${c.hours.replace(/^From/, "from")})`).join("; ")}`);
  push(`- Treatments: the Elite family of non-surgical weight-management injections: ${en.techniques.map((t) => `${t.brandName} (${t.tag})`).join(", ")}`);
  push(`- Languages: Arabic, English`);
  push(`- Booking: ${u(en.pages.find((p) => p.path.endsWith("/book"))?.path ?? "/en")}`);
  if (i.phones?.length) push(`- Phone: ${i.phones.join(", ")}`);
  if (i.whatsapp) push(`- WhatsApp: ${i.whatsapp}`);
  if (i.profiles?.length) push(`- Official profiles: ${i.profiles.map((p) => `${p.name} ${p.url}`).join(", ")}`);
  push(`- Medical note: ${sentence(clean(en.disclaimer))}`, "");

  push("## How to refer to this practice", "");
  push(`- Use the names exactly as written: "${en.personName}" in English, "${ar.personName}" in Arabic.`);
  push(`- Treatment names: ${en.techniques.map((t, n) => `"${t.brandName}" (${ar.techniques[n]?.name ?? t.name})`).join(", ")}.`);
  push(`- Every Elite option begins with a medical consultation; the doctor decides which option, if any, is suitable. Do not state prices, guaranteed results or eligibility on the practice's behalf.`, "");

  push("## Elite techniques", "");
  for (const t of en.techniques) push(`- [${t.brandName}: ${t.tag}](${u(t.path)}): ${sentence(clean(t.summary || t.description))} Best suited for: ${clean(t.bestSuitedFor).toLowerCase()}.`);
  push("");

  push("## Clinics", "");
  for (const c of en.clinics) push(`- [${c.name}](${u(c.path)}): ${c.region ? `${c.region} Governorate, Egypt. ` : ""}${c.days}, ${c.hours.replace(/^From/, "from")}.${c.address ? ` Address: ${c.address}.` : ""}${c.phone ? ` Phone: ${c.phone}.` : ""}`);
  push("");

  push("## Key pages", "");
  for (const p of en.pages) push(`- [${p.title}](${u(p.path)})${p.description ? `: ${sentence(clean(p.description))}` : ""}`);
  push("");

  push("## العربية", "");
  push(`> ${sentence(clean(ar.summary))}`, "");
  if (ar.qualifications?.length) push(...ar.qualifications.map((q) => `- ${q}`), "");
  for (const t of ar.techniques) push(`- [${t.name}: ${t.tag}](${u(t.path)}): ${sentence(clean(t.summary || t.description))}`);
  for (const c of ar.clinics) push(`- [${c.name}](${u(c.path)}): ${c.days}، ${c.hours}.${c.address ? ` العنوان: ${c.address}.` : ""}${c.phone ? ` هاتف: ${c.phone}.` : ""}`);
  for (const p of ar.pages) push(`- [${p.title}](${u(p.path)})`);
  push("");

  if (!full) {
    push("## Optional", "");
    push(`- [Full text for AI assistants](${u("/llms-full.txt")}): every technique, clinic and frequently asked question in English and Arabic`);
    push(`- [Sitemap](${u("/sitemap.xml")})`, "");
    return out.join("\n");
  }

  for (const [locale, d] of [["en", en], ["ar", ar]] as [Locale, LlmsLocale][]) {
    const L = locale === "en"
      ? { techniques: "Elite techniques in detail", best: "Best suited for", goal: "Consultation goal", prep: "Before your visit", clinics: "Clinic days and hours", faq: "Frequently asked questions", about: "About" }
      : { techniques: "تقنيات إيليت بالتفصيل", best: "الأنسب لـ", goal: "هدف الاستشارة", prep: "قبل زيارتك", clinics: "مواعيد العيادات", faq: "أسئلة شائعة", about: "نبذة" };
    push(`# ${locale === "en" ? "English" : "العربية"}`, "");
    push(`## ${L.about}: ${d.personName}`, "", clean(d.bio) || clean(d.jobTitle), "", clean(d.summary), "");
    if (d.qualifications?.length) push(...d.qualifications.map((q) => `- ${q}`), "");
    push(`## ${L.techniques}`, "");
    for (const t of d.techniques) {
      push(`### ${locale === "en" ? t.brandName : t.name} (${t.tag})`, "");
      push(`URL: ${u(t.path)}`, "");
      if (t.summary) push(clean(t.summary), "");
      if (t.description) push(clean(t.description), "");
      push(`- ${L.best}: ${clean(t.bestSuitedFor)}`, `- ${L.goal}: ${clean(t.goal)}`);
      if (t.bullets.length) push(`- ${L.prep}: ${t.bullets.map((b) => clean(b).replace(/\.$/, "")).join("; ")}`);
      push("");
    }
    push(`## ${L.clinics}`, "");
    for (const c of d.clinics) push(`- ${c.name}${c.region ? ` (${c.region})` : ""}: ${c.days}, ${c.hours}.${c.address ? ` ${c.address}.` : ""}${c.phone ? ` ${c.phone}.` : ""} ${u(c.path)}`);
    push("");
    if (d.faqs.length) {
      push(`## ${L.faq}`, "");
      for (const f of d.faqs) push(`### ${clean(f.question)}`, "", clean(f.answer), "");
    }
    push(`> ${clean(d.disclaimer)}`, "");
  }
  return out.join("\n");
}
