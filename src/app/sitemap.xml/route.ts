import { env } from "@/env";
import { routes } from "@/lib/routes";
import { buildSitemapXml, type SitemapEntry } from "@/lib/seo/sitemap";
import type { Locale } from "@/lib/i18n/locales";
import { resultsPages } from "@/lib/results";
import * as c from "@/server/content/cached";

/**
 * Sitemap with hreflang alternates (plan 4.3). Rendered at request time from cached data, so the
 * build needs no database and the domain comes from SITE_URL. noindex pages are never listed.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = env().SITE_URL;
  const both = (f: (l: Locale) => string) => ({ ar: f("ar"), en: f("en") });
  const entries: SitemapEntry[] = [both(routes.home), both(routes.techniques), both(routes.clinics), both(routes.faq)].map((alternates) => ({ alternates }));

  // Pages backed by a page row: listed unless the row is noindex (privacy placeholder, v0.5).
  const pageRoutes: [string, (l: Locale) => string][] = [
    ["about", routes.about], ["process", routes.process], ["book", routes.book], ["compare", routes.compare], ["quiz", routes.quiz],
    ["medical-disclaimer", (l) => routes.legal(l, "medical-disclaimer")], ["privacy", (l) => routes.legal(l, "privacy")],
  ];
  for (const [key, route] of pageRoutes) {
    const [ar, en] = await Promise.all([c.getPage(key, "ar"), c.getPage(key, "en")]);
    const alternates = { ...(ar && !ar.noindex ? { ar: route("ar") } : {}), ...(en && !en.noindex ? { en: route("en") } : {}) };
    if (Object.keys(alternates).length) entries.push({ alternates, lastmod: String((en ?? ar)!.contentUpdatedAt) });
  }
  // Results: listed once there is a review or a before/after image, one entry per numbered page.
  const [testimonials, results] = await Promise.all([c.getTestimonials(false), c.getResults()]);
  if (testimonials.length || results.length) for (let n = 1; n <= resultsPages(testimonials.length, results.length); n++) entries.push({ alternates: both((l) => routes.results(l, n)) });
  const [clinicsAr, clinicsEn] = await Promise.all([c.getClinics("ar"), c.getClinics("en")]);
  for (const cl of clinicsEn) {
    const ar = clinicsAr.find((x) => x.key === cl.key);
    entries.push({ alternates: { en: routes.clinic("en", cl.slug), ...(ar ? { ar: routes.clinic("ar", ar.slug) } : {}) }, lastmod: String(cl.contentUpdatedAt) });
  }
  const [faqAr, faqEn] = await Promise.all([c.getFaqs("ar", false), c.getFaqs("en", false)]);
  for (const f of [...faqEn, ...faqAr.filter((x) => !faqEn.some((y) => y.faqId === x.faqId))]) {
    if (!f.hasPage) continue;
    const ar = faqAr.find((x) => x.faqId === f.faqId && x.hasPage && !x.noindex);
    const en = faqEn.find((x) => x.faqId === f.faqId && x.hasPage && !x.noindex);
    const alternates = { ...(ar ? { ar: routes.faqItem("ar", ar.slug) } : {}), ...(en ? { en: routes.faqItem("en", en.slug) } : {}) };
    if (Object.keys(alternates).length) entries.push({ alternates });
  }

  const slugs = await c.getTechniqueSlugs();
  for (const s of Object.values(slugs)) {
    entries.push({ alternates: Object.fromEntries(Object.entries(s).map(([l, slug]) => [l, routes.technique(l as Locale, slug!)])) });
  }
  const [catAr, catEn] = await Promise.all([c.getCategories("ar"), c.getCategories("en")]);
  // The journal and its categories are listed only while they have articles.
  const [artAr, artEn] = await Promise.all([c.getArticles("ar", "", 0, 0), c.getArticles("en", "", 0, 0)]);
  const articles = [...artAr.items, ...artEn.items];
  if (articles.length) entries.push({ alternates: both((l) => routes.journal(l)) });
  for (const cat of catEn) {
    if (!articles.some((a) => a.categoryKey === cat.key)) continue;
    const ar = catAr.find((x) => x.key === cat.key);
    entries.push({ alternates: { en: routes.category("en", cat.slug), ...(ar ? { ar: routes.category("ar", ar.slug) } : {}) } });
  }
  const byArticle = new Map<string, { ar?: (typeof artAr.items)[number]; en?: (typeof artEn.items)[number] }>();
  for (const a of artAr.items) byArticle.set(a.articleId, { ...byArticle.get(a.articleId), ar: a });
  for (const a of artEn.items) byArticle.set(a.articleId, { ...byArticle.get(a.articleId), en: a });
  for (const pair of byArticle.values()) {
    // Sample and other noindex articles are excluded (plan 15.2).
    const ar = pair.ar && !pair.ar.noindex ? pair.ar : undefined;
    const en = pair.en && !pair.en.noindex ? pair.en : undefined;
    if (!ar && !en) continue;
    entries.push({
      alternates: { ...(ar ? { ar: routes.article("ar", ar.slug) } : {}), ...(en ? { en: routes.article("en", en.slug) } : {}) },
      lastmod: String((en ?? ar)!.contentUpdatedAt),
    });
  }

  return new Response(buildSitemapXml(siteUrl, entries), {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
