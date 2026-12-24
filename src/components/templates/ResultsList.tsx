import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import type { Locale } from "@/lib/i18n/locales";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, webPage } from "@/lib/seo/jsonld";
import { offsetFor, pageCount, parsePageParam } from "@/lib/pagination";
import { RESULTS_PAGE_SIZE } from "@/lib/results";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { Results } from "@/components/sections/Later";
import { PageIntro, Pagination, Prose } from "@/components/templates/Inner";
import { getSiteData } from "@/server/content/site";
import { seoContext } from "@/server/content/page";
import * as c from "@/server/content/cached";


/**
 * /results and /results/page/[n] (plan v0.5, decision 4): the homepage Results section with every
 * published testimonial, from the same rows. Indexable once it has a review; the launch check
 * still fails while sample reviews are published (D-20).
 */
async function resolve(locale: Locale, rawPage: string | undefined) {
  const parsed = parsePageParam(rawPage);
  if (parsed.kind === "not-found") notFound();
  if (parsed.kind === "redirect-first") permanentRedirect(routes.results(locale));
  const all = await c.getTestimonials(false);
  const pages = pageCount(all.length, RESULTS_PAGE_SIZE);
  if (parsed.page > pages) notFound();
  const start = offsetFor(parsed.page, RESULTS_PAGE_SIZE);
  return {
    page: parsed.page, pages,
    items: all.slice(start, start + RESULTS_PAGE_SIZE),
    alternates: { ar: routes.results("ar", parsed.page), en: routes.results("en", parsed.page) },
  };
}


export async function resultsMetadata(locale: Locale, rawPage?: string): Promise<Metadata> {
  const site = await getSiteData(locale);
  const [{ siteUrl, brand }, page, r] = await Promise.all([seoContext(site), c.getPage("results", locale), resolve(locale, rawPage)]);
  const title = [page?.metaTitle ?? page?.title ?? "", r.page > 1 ? `${r.page}` : ""].filter(Boolean).join(" · ");
  return buildMetadata({ siteUrl, locale, alternates: r.alternates, brand, title, description: page?.metaDescription ?? "", noindex: !r.items.length });
}

export async function ResultsList({ locale, rawPage }: { locale: Locale; rawPage?: string }) {
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, page, r] = await Promise.all([seoContext(site), c.getPage("results", locale), resolve(locale, rawPage)]);
  const path = routes.results(locale, r.page);
  const ui = site.ui;
  return (
    <>
      <SiteShell site={site} onHome={false} alternates={r.alternates}>
        <PageIntro locale={locale} eyebrow={brand} title={page?.title ?? ""} />
        {r.items.length > 0 ? <Results site={site} testimonials={r.items} allHref={null}>
          <Pagination locale={locale} page={r.page} pages={r.pages} href={(n) => routes.results(locale, n)} labels={{ previous: ui["pagination.previous"] ?? "", next: ui["pagination.next"] ?? "", label: ui["pagination.label"] ?? "" }} />
        </Results> : <Prose locale={locale} paragraphs={[locale === "ar" ? "سننشر هنا تجارب المرضى قريبًا، بعد موافقتهم." : "Patient experiences will be published here soon, with their consent."]} />}
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, page?.title ?? "", locale, "CollectionPage"),
        breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: page?.title ?? "", path: routes.results(locale) }, ...(r.page > 1 ? [{ name: `${page?.title ?? ""} ${r.page}`, path }] : [])]),
      ]} />
    </>
  );
}
