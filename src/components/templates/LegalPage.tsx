import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/lib/i18n/locales";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, webPage } from "@/lib/seo/jsonld";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { PageIntro, Prose } from "@/components/templates/Inner";
import { getSiteData } from "@/server/content/site";
import { seoContext } from "@/server/content/page";
import * as c from "@/server/content/cached";

type LegalKey = "privacy" | "medical-disclaimer";
const both = (key: LegalKey) => ({ ar: routes.legal("ar", key), en: routes.legal("en", key) });

/** Legal and trust pages (plan 3.5): page_translation title and paragraphs, robots from the row. */
export async function legalMetadata(locale: Locale, key: LegalKey): Promise<Metadata> {
  const site = await getSiteData(locale);
  const [{ siteUrl, brand }, page] = await Promise.all([seoContext(site), c.getPage(key, locale)]);
  // A missing row reads as noindex; the privacy placeholder is seeded noindex (decision 2, v0.5).
  return buildMetadata({ siteUrl, locale, alternates: both(key), brand, title: page?.metaTitle ?? page?.title ?? "", description: page?.metaDescription ?? "", noindex: page?.noindex ?? true });
}

export async function LegalPage({ locale, pageKey }: { locale: Locale; pageKey: LegalKey }) {
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, page] = await Promise.all([seoContext(site), c.getPage(pageKey, locale)]);
  if (!page) notFound();
  const path = routes.legal(locale, pageKey);
  const paragraphs = (page.body as { paragraphs?: string[] } | null)?.paragraphs ?? [];
  return (
    <>
      <SiteShell site={site} onHome={false} alternates={both(pageKey)}>
        <PageIntro locale={locale} eyebrow={brand} title={page.title} />
        <Prose locale={locale} paragraphs={paragraphs} />
      </SiteShell>
      <JsonLd nodes={[...graph, webPage(siteUrl, path, page.title, locale), breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: page.title, path }])]} />
    </>
  );
}
