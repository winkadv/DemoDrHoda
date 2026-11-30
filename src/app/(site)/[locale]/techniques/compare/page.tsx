import type { Metadata } from "next";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, ids, webPage } from "@/lib/seo/jsonld";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { CompareTable } from "@/components/sections/Elite";
import { PageIntro, TechniqueLinks } from "@/components/templates/Inner";
import { wrap } from "@/components/c1/styles";
import { getSiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import * as c from "@/server/content/cached";

export const revalidate = 86400;
type Props = { params: Promise<{ locale: string }> };
const alternates = { ar: routes.compare("ar"), en: routes.compare("en") };

/** Side-by-side comparison (plan 3.2): the homepage comparison table from the same section row. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, brand }, page] = await Promise.all([seoContext(site), c.getPage("compare", locale)]);
  return buildMetadata({ siteUrl, locale, alternates, brand, title: page?.metaTitle ?? page?.title ?? "", description: page?.metaDescription ?? "" });
}

export default async function ComparePage({ params }: Props) {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, page, techniquesPage] = await Promise.all([seoContext(site), c.getPage("compare", locale), c.getPage("techniques", locale)]);
  const path = routes.compare(locale);
  const items = site.techniques.map((x) => ({ key: x.key, href: routes.technique(locale, x.slug), brandName: x.brandName, tag: x.tag }));
  return (
    <>
      <SiteShell site={site} onHome={false} alternates={alternates}>
        <PageIntro locale={locale} eyebrow={techniquesPage?.title ?? brand} title={page?.title ?? ""} />
        <section className="c1-index pb-section" id="c1-index">
          <div className={wrap}>
            <CompareTable site={site} content={site.sections.compare as never} quizHref={routes.quiz(locale)} ui={site.ui} heading={false} />
            <div className="mt-[72px]"><TechniqueLinks locale={locale} items={items} /></div>
          </div>
        </section>
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, page?.title ?? "", locale, "WebPage", { about: items.map((x) => ({ "@id": ids.service(siteUrl, x.href.split("/").pop()!) })), mainContentOfPage: { "@type": "Table" } }),
        breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: techniquesPage?.title ?? "", path: routes.techniques(locale) }, { name: page?.title ?? "", path }]),
      ]} />
    </>
  );
}
