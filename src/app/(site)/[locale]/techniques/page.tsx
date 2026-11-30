import type { Metadata } from "next";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, ids, itemList, webPage } from "@/lib/seo/jsonld";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { CompareTable } from "@/components/sections/Elite";
import { Difference } from "@/components/sections/Story";
import { PageIntro, TechniqueLinks } from "@/components/templates/Inner";
import { getSiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import * as c from "@/server/content/cached";
import { wrap } from "@/components/c1/styles";

export const revalidate = 86400;
type Props = { params: Promise<{ locale: string }> };
const alternates = { ar: routes.techniques("ar"), en: routes.techniques("en") };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, brand }, page] = await Promise.all([seoContext(site), c.getPage("techniques", locale)]);
  return buildMetadata({ siteUrl, locale, alternates, brand, title: page?.metaTitle ?? page?.title ?? "", description: page?.metaDescription ?? "" });
}

export default async function TechniquesPage({ params }: Props) {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, page] = await Promise.all([seoContext(site), c.getPage("techniques", locale)]);
  const idx = site.sections.index as { h2: { ar: string; en: string }; note: { ar: string; en: string } };
  const cmp = site.sections.compare as never;
  const path = routes.techniques(locale);
  const items = site.techniques.map((x) => ({ key: x.key, href: routes.technique(locale, x.slug), brandName: x.brandName, tag: x.tag }));

  return (
    <>
      <SiteShell site={site} onHome={false} alternates={alternates}>
        <PageIntro locale={locale} eyebrow={brand} title={page?.title ?? ""} lead={idx.h2[locale]} />
        <section className="c1-index pb-section" id="c1-index">
          <div className={wrap}>
            <TechniqueLinks locale={locale} items={items} />
            <p className="c1-note mt-[32px] text-[13px] opacity-[.65] max-w-[70ch] leading-[1.6]"><span className={locale}>{idx.note[locale]}</span></p>
            <CompareTable site={site} content={cmp} quizHref={routes.quiz(locale)} ui={site.ui} />
          </div>
        </section>
        <Difference site={site} />
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, page?.title ?? "", locale, "CollectionPage", { about: { "@id": ids.org(siteUrl) } }),
        itemList(siteUrl, items.map((x) => ({ path: x.href, name: x.brandName }))),
        breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: page?.title ?? "", path }]),
      ]} />
    </>
  );
}
