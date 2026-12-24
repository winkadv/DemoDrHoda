import type { Metadata } from "next";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, clinic as clinicNode, webPage } from "@/lib/seo/jsonld";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { CLINIC_REGION, clinicCity } from "@/lib/seo/entity";
import { Clinics } from "@/components/sections/Later";
import { PageIntro } from "@/components/templates/Inner";
import { readContacts } from "@/lib/content/settings";
import type { Chrome } from "@/components/layout/Header";
import { flip, link } from "@/components/c1/styles";
import { makeT } from "@/components/c1/t";
import { Icon } from "@/components/c1/icons";
import { getSiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import * as c from "@/server/content/cached";

export const revalidate = 86400;
type Props = { params: Promise<{ locale: string }> };
const alternates = { ar: routes.clinics("ar"), en: routes.clinics("en") };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, brand }, page] = await Promise.all([seoContext(site), c.getPage("clinics", locale)]);
  return buildMetadata({ siteUrl, locale, alternates, brand, title: page?.metaTitle ?? page?.title ?? "", description: page?.metaDescription ?? "" });
}

export default async function ClinicsPage({ params }: Props) {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, page] = await Promise.all([seoContext(site), c.getPage("clinics", locale)]);
  const path = routes.clinics(locale);
  const contacts = readContacts(site.settings);
  const chrome = site.settings.chrome as Chrome;
  return (
    <>
      <SiteShell site={site} onHome={false} alternates={alternates}>
        <PageIntro locale={locale} eyebrow={brand} title={page?.title ?? ""} lead={page?.metaDescription}>
          <p className="mt-[40px]"><a className={link.base} href={routes.book(locale)}>{makeT(locale)(chrome.nav.book)}<Icon name="arrow-right" className={flip} /></a></p>
        </PageIntro>
        <Clinics site={site} linkPages />
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, page?.title ?? "", locale, "CollectionPage"),
        ...site.clinics.map((cl) => clinicNode({
          siteUrl, slug: cl.slug, path: routes.clinic(locale, cl.slug), name: cl.name, description: cl.description, mapUrl: cl.mapUrl, gbpUrl: cl.gbpUrl,
          telephone: cl.phoneE164 ?? contacts.phoneE164, hours: cl.hours.map((h) => ({ weekday: h.weekday, opensAt: String(h.opensAt), closesAt: String(h.closesAt) })),
          serviceSlugs: site.techniques.map((x) => x.slug),
          locality: clinicCity(cl.name), region: CLINIC_REGION[cl.key]?.[locale], streetAddress: cl.address, lat: cl.lat, lng: cl.lng,
        })),
        breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: page?.title ?? "", path }]),
      ]} />
    </>
  );
}
