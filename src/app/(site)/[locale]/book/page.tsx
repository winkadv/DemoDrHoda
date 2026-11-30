import type { Metadata } from "next";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, ids, webPage } from "@/lib/seo/jsonld";
import { absoluteUrl } from "@/lib/site-url";
import { SiteShell, bookingProps } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { Clinics } from "@/components/sections/Later";
import { PageIntro } from "@/components/templates/Inner";
import { BookingOverlay } from "@/components/features/booking/BookingOverlay";
import { wrap } from "@/components/c1/styles";
import { getSiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import * as c from "@/server/content/cached";

export const revalidate = 86400;
type Props = { params: Promise<{ locale: string }> };
const alternates = { ar: routes.book("ar"), en: routes.book("en") };

/**
 * Indexable booking page (decision C-14): intro, the booking steps rendered inline (same component
 * as the overlay), and the clinics. Deep links: ?clinic=tanta&technique=less.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, brand }, page] = await Promise.all([seoContext(site), c.getPage("book", locale)]);
  return buildMetadata({ siteUrl, locale, alternates, brand, title: page?.metaTitle ?? page?.title ?? "", description: page?.metaDescription ?? "" });
}

export default async function BookPage({ params }: Props) {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, page] = await Promise.all([seoContext(site), c.getPage("book", locale)]);
  const path = routes.book(locale);
  return (
    <>
      <SiteShell site={site} onHome={false} alternates={alternates} overlay={false}>
        <PageIntro locale={locale} eyebrow={brand} title={page?.title ?? ""} lead={page?.metaDescription} />
        <section className="c1-book pb-section">
          <div className={wrap}>
            <BookingOverlay {...bookingProps(site)} inline />
          </div>
        </section>
        <Clinics site={site} linkPages />
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, page?.title ?? "", locale, "WebPage", {
          about: { "@id": ids.org(siteUrl) },
          potentialAction: { "@type": "ReserveAction", target: { "@type": "EntryPoint", urlTemplate: `${absoluteUrl(siteUrl, path)}#book`, inLanguage: locale } },
        }),
        breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: page?.title ?? "", path }]),
      ]} />
    </>
  );
}
