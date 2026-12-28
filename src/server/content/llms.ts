import "server-only";
import { env } from "@/env";
import type { Locale } from "@/lib/i18n/locales";
import { routes } from "@/lib/routes";
import { CLINIC_REGION } from "@/lib/seo/entity";
import { buildLlmsTxt, type LlmsLocale } from "@/lib/seo/llms";
import { liveSocials, readContacts, readMorePhones } from "@/lib/content/settings";
import * as c from "./cached";

const PAGES: [string, (l: Locale) => string][] = [
  ["about", routes.about], ["techniques", routes.techniques], ["compare", routes.compare], ["quiz", routes.quiz], ["process", routes.process],
  ["clinics", routes.clinics], ["results", (l) => routes.results(l)], ["faq", routes.faq], ["book", routes.book], ["journal", (l) => routes.journal(l)],
  ["medical-disclaimer", (l) => routes.legal(l, "medical-disclaimer")],
];

async function localeData(locale: Locale): Promise<{ data: LlmsLocale; updated: number }> {
  const [person, home, techniques, clinics, faqs, settings, testimonials, results, articles, pages] = await Promise.all([
    c.getPerson("dr-hoda-hatem", locale), c.getPage("home", locale), c.getTechniques(locale), c.getClinics(locale), c.getFaqs(locale, false), c.getSettings(),
    c.getTestimonials(false), c.getResults(), c.getArticles(locale, "", 1, 0),
    Promise.all(PAGES.map(([key]) => c.getPage(key, locale))),
  ]);
  const disclaimer = (settings.disclaimer as { text?: Record<Locale, string> } | undefined)?.text?.[locale] ?? "";
  const dates = [...techniques, ...pages.filter(Boolean), home].map((x) => (x?.contentUpdatedAt ? new Date(x.contentUpdatedAt).getTime() : 0));
  return {
    updated: Math.max(0, ...dates),
    data: {
      personName: person?.name ?? "",
      jobTitle: person?.jobTitle ?? "",
      bio: person?.bio ?? person?.shortBio ?? "",
      qualifications: (person?.credentials ?? []).map((q) => [q.title[locale], q.issuer?.[locale]].filter(Boolean).join(locale === "ar" ? "، " : ", ")),
      summary: home?.metaDescription ?? "",
      disclaimer,
      techniques: techniques.map((t) => ({
        slug: t.slug, path: routes.technique(locale, t.slug), brandName: t.brandName, name: t.name, tag: t.tag ?? "", summary: t.summary ?? t.lead ?? "",
        description: t.description ?? "", bestSuitedFor: t.bestSuitedFor ?? "", goal: t.goal ?? "", bullets: t.bullets ?? [],
      })),
      clinics: clinics.map((cl) => ({ path: routes.clinic(locale, cl.slug), name: cl.name, region: CLINIC_REGION[cl.key]?.[locale], days: cl.daysLabel ?? "", hours: cl.hoursLabel ?? "", address: cl.address ?? undefined, phone: cl.phoneE164 ?? readContacts(settings).phoneE164 ?? undefined })),
      pages: PAGES.flatMap(([key, route], n) => {
        if ((key === "results" && !testimonials.length && !results.length) || (key === "journal" && !articles.total)) return [];
        const p = pages[n];
        return p && !p.noindex ? [{ title: p.metaTitle ?? p.title, path: route(locale), description: p.metaDescription ?? undefined }] : [];
      }),
      faqs: faqs.filter((f) => !f.noindex).map((f) => ({ question: f.question, answer: f.shortAnswer })),
    },
  };
}

export async function llmsTxt(full: boolean): Promise<string> {
  const [ar, en, settings] = await Promise.all([localeData("ar"), localeData("en"), c.getSettings()]);
  const { phoneE164, whatsappE164 } = readContacts(settings);
  const updated = new Date(Math.max(ar.updated, en.updated) || Date.now()).toISOString().slice(0, 10);
  return buildLlmsTxt({ siteUrl: env().SITE_URL, updated, phones: [...(phoneE164 ? [phoneE164] : []), ...readMorePhones(settings)], whatsapp: whatsappE164, profiles: liveSocials(settings), ar: ar.data, en: en.data }, full);
}
