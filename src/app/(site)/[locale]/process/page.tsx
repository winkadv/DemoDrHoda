import type { Metadata } from "next";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, webPage } from "@/lib/seo/jsonld";
import { absoluteUrl } from "@/lib/site-url";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { Process } from "@/components/sections/Later";
import { PageIntro } from "@/components/templates/Inner";
import { getSiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import * as c from "@/server/content/cached";

export const revalidate = 86400;
type Props = { params: Promise<{ locale: string }> };
const alternates = { ar: routes.process("ar"), en: routes.process("en") };

/** The Elite process (plan v0.5, decision 4): the homepage Process section from the same process_step rows. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, brand }, page] = await Promise.all([seoContext(site), c.getPage("process", locale)]);
  return buildMetadata({ siteUrl, locale, alternates, brand, title: page?.metaTitle ?? page?.title ?? "", description: page?.metaDescription ?? "" });
}

export default async function ProcessPage({ params }: Props) {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, page, steps] = await Promise.all([seoContext(site), c.getPage("process", locale), c.getProcessSteps()]);
  const path = routes.process(locale);
  return (
    <>
      <SiteShell site={site} onHome={false} alternates={alternates}>
        <PageIntro locale={locale} eyebrow={brand} title={page?.title ?? ""} />
        <Process site={site} steps={steps} />
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, page?.title ?? "", locale, "WebPage", {
          mainEntity: {
            "@type": "ItemList",
            itemListElement: steps.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.title[locale], description: s.body[locale], url: `${absoluteUrl(siteUrl, path)}#c1-process` })),
          },
        }),
        breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: page?.title ?? "", path }]),
      ]} />
    </>
  );
}
