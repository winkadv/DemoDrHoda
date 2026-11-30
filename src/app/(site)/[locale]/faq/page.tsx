import type { Metadata } from "next";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, faqPage, webPage } from "@/lib/seo/jsonld";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { FaqSection } from "@/components/sections/Later";
import { PageIntro } from "@/components/templates/Inner";
import { getSiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import * as c from "@/server/content/cached";

export const revalidate = 86400;
type Props = { params: Promise<{ locale: string }> };
const alternates = { ar: routes.faq("ar"), en: routes.faq("en") };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, brand }, page] = await Promise.all([seoContext(site), c.getPage("faq", locale)]);
  return buildMetadata({ siteUrl, locale, alternates, brand, title: page?.metaTitle ?? page?.title ?? "", description: page?.metaDescription ?? "" });
}

export default async function FaqPage({ params }: Props) {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, page, faqs] = await Promise.all([seoContext(site), c.getPage("faq", locale), c.getFaqs(locale, false)]);
  const path = routes.faq(locale);
  // FAQs whose primary page is the hub are marked up here, exactly once site-wide (plan 4.2).
  const hubFaqs = faqs.filter((f) => f.primaryPage === "hub");
  return (
    <>
      <SiteShell site={site} onHome={false} alternates={alternates}>
        <PageIntro locale={locale} eyebrow={brand} title={page?.title ?? ""} />
        <FaqSection site={site} faqs={faqs} />
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, page?.title ?? "", locale, "WebPage"),
        faqPage(siteUrl, path, locale, hubFaqs.map((f) => ({ question: f.question, answer: f.shortAnswer }))),
        breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: page?.title ?? "", path }]),
      ]} />
    </>
  );
}
