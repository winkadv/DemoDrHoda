import type { Metadata } from "next";
import { routes } from "@/lib/routes";
import { mediaSrc } from "@/lib/media-url";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, ids, webPage } from "@/lib/seo/jsonld";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { About, Credentials, Philosophy } from "@/components/sections/Story";
import { PageIntro } from "@/components/templates/Inner";
import { getSiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import * as c from "@/server/content/cached";

export const revalidate = 86400;
type Props = { params: Promise<{ locale: string }> };
const alternates = { ar: routes.about("ar"), en: routes.about("en") };

/**
 * About Dr. Hoda (plan v0.5, decision 4): the homepage About, Credentials and Philosophy sections,
 * rendered by the same components from the same page_section rows, so there is one copy to edit.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, brand }, page] = await Promise.all([seoContext(site), c.getPage("about", locale)]);
  const portrait = site.media[(site.sections.about as { portraitId: string }).portraitId];
  return buildMetadata({ siteUrl, locale, alternates, brand, type: "profile", title: page?.metaTitle ?? page?.title ?? "", description: page?.metaDescription ?? "", image: portrait ? mediaSrc(portrait.key) : undefined });
}

export default async function AboutPage({ params }: Props) {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand, person }, page] = await Promise.all([seoContext(site), c.getPage("about", locale)]);
  const path = routes.about(locale);
  return (
    <>
      <SiteShell site={site} onHome={false} alternates={alternates}>
        <PageIntro locale={locale} eyebrow={brand} title={page?.title ?? ""} />
        <About site={site} qualifications={person?.credentials} />
        <Credentials site={site} />
        <Philosophy site={site} />
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, page?.title ?? "", locale, "ProfilePage", { mainEntity: { "@id": ids.person(siteUrl) }, about: { "@id": ids.person(siteUrl) } }),
        breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: page?.title ?? "", path }]),
      ]} />
    </>
  );
}
