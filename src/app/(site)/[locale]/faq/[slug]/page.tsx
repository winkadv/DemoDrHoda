import type { Metadata } from "next";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, faqPage, webPage } from "@/lib/seo/jsonld";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { PageIntro, Prose } from "@/components/templates/Inner";
import { getSiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import { redirectOrNotFound } from "@/server/content/redirects";
import * as c from "@/server/content/cached";

export const revalidate = 86400;
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ locale: string; slug: string }> };

/** A question with a long answer gets its own page (plan 3.2) when the editor enables `has_page`. */
async function load(params: Props["params"]) {
  const locale = await localeFrom(params);
  const slug = decodeURIComponent((await params).slug);
  const [faqs, other] = await Promise.all([c.getFaqs(locale, false), c.getFaqs(locale === "ar" ? "en" : "ar", false)]);
  const faq = faqs.find((f) => f.slug === slug && f.hasPage);
  if (!faq) return redirectOrNotFound(routes.faqItem(locale, slug));
  const twin = other.find((f) => f.faqId === faq.faqId && f.hasPage);
  const otherLocale = locale === "ar" ? "en" : "ar";
  const alternates = { [locale]: routes.faqItem(locale, faq.slug), [otherLocale]: twin ? routes.faqItem(otherLocale, twin.slug) : routes.faq(otherLocale) } as Record<"ar" | "en", string>;
  return { locale, faq, alternates, hreflang: twin ? alternates : { [locale]: alternates[locale] } };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, faq, hreflang } = await load(params);
  const { siteUrl, brand } = await seoContext(await getSiteData(locale));
  return buildMetadata({ siteUrl, locale, alternates: hreflang, brand, title: faq.metaTitle ?? faq.question, description: faq.metaDescription ?? faq.shortAnswer, noindex: faq.noindex });
}

export default async function FaqItemPage({ params }: Props) {
  const { locale, faq, alternates } = await load(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, hub] = await Promise.all([seoContext(site), c.getPage("faq", locale)]);
  const path = routes.faqItem(locale, faq.slug);
  const long = (faq.longAnswer as { paragraphs?: string[] } | null)?.paragraphs ?? [];
  return (
    <>
      <SiteShell site={site} onHome={false} alternates={alternates}>
        <PageIntro locale={locale} eyebrow={hub?.title ?? brand} title={faq.question} lead={faq.shortAnswer} />
        {long.length > 0 && <Prose locale={locale} paragraphs={long} />}
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, faq.question, locale),
        ...(faq.primaryPage === "own" ? [faqPage(siteUrl, path, locale, [{ question: faq.question, answer: [faq.shortAnswer, ...long].join(" ") }])] : []),
        breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: hub?.title ?? "", path: routes.faq(locale) }, { name: faq.question, path }]),
      ]} />
    </>
  );
}
