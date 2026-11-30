import type { Metadata } from "next";
import { redirectOrNotFound } from "@/server/content/redirects";
import type { Locale } from "@/lib/i18n/locales";
import { routes } from "@/lib/routes";
import { mediaSrc } from "@/lib/media-url";
import { buildMetadata } from "@/lib/seo/metadata";
import { blogPosting, breadcrumbs, ids, webPage } from "@/lib/seo/jsonld";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { articleMeta } from "@/components/sections/Later";
import { PageIntro, Prose } from "@/components/templates/Inner";
import { flip, link, meta, wrap } from "@/components/c1/styles";
import { Icon } from "@/components/c1/icons";
import { getSiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import * as c from "@/server/content/cached";

export const revalidate = 86400;
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ locale: string; slug: string }> };

async function load(params: Props["params"]) {
  const locale = await localeFrom(params);
  const { slug } = await params;
  const article = await c.getArticle(locale, decodeURIComponent(slug));
  if (!article) return redirectOrNotFound(routes.article(locale, decodeURIComponent(slug)));
  // Missing translation: the language switch falls back to that language's journal (plan 3.1).
  const alternates = Object.fromEntries((["ar", "en"] as const).map((l) => [l, article.alternates[l] ? routes.article(l, article.alternates[l]!) : routes.journal(l)])) as Record<Locale, string>;
  const hreflang = Object.fromEntries(Object.entries(article.alternates).map(([l, s]) => [l, routes.article(l as Locale, s!)])) as Partial<Record<Locale, string>>;
  return { locale, article, alternates, hreflang };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, article, hreflang } = await load(params);
  const site = await getSiteData(locale);
  const { siteUrl, brand } = await seoContext(site);
  const cover = article.coverMediaId ? site.media[article.coverMediaId] : undefined;
  return buildMetadata({
    siteUrl, locale, alternates: hreflang, brand, type: "article",
    title: article.metaTitle ?? article.title,
    description: article.metaDescription ?? article.excerpt ?? article.title,
    image: cover ? mediaSrc(cover.key) : undefined,
    noindex: article.noindex,
    publishedTime: article.publishedAt ? String(article.publishedAt) : undefined,
    modifiedTime: article.contentUpdatedAt ? String(article.contentUpdatedAt) : undefined,
  });
}

export default async function ArticlePage({ params }: Props) {
  const { locale, article: a, alternates } = await load(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, categories, journalPage] = await Promise.all([seoContext(site), c.getCategories(locale), c.getPage("journal", locale)]);
  const category = categories.find((x) => x.key === a.categoryKey);
  const path = routes.article(locale, a.slug);
  const body = ((a.body as { paragraphs?: string[] } | null)?.paragraphs ?? []);
  const cover = a.coverMediaId ? site.media[a.coverMediaId] : undefined;
  const j = site.sections.journal as { allLink: { ar: string; en: string } };

  return (
    <>
      <SiteShell site={site} onHome={false} alternates={alternates}>
        <PageIntro locale={locale} title={a.title} lead={a.excerpt}>
          <span className={meta}><span className={locale}>{articleMeta(site, a, categories)}</span></span>
        </PageIntro>
        <Prose locale={locale} paragraphs={body.length ? body : [site.ui["article.comingSoon"] ?? ""]} />
        <section className="pb-section">
          <div className={wrap}><a className={link.base} href={routes.journal(locale)}><span className={locale}>{j.allLink[locale]}</span><Icon name="arrow-right" className={flip} /></a></div>
        </section>
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, a.title, locale, "MedicalWebPage", { reviewedBy: { "@id": ids.person(siteUrl) } }),
        blogPosting({
          siteUrl, path, locale, headline: a.title, description: a.excerpt ?? a.title, section: category?.name ?? "",
          datePublished: a.publishedAt ? new Date(a.publishedAt).toISOString() : undefined,
          dateModified: a.contentUpdatedAt ? new Date(a.contentUpdatedAt).toISOString() : undefined,
          image: cover ? mediaSrc(cover.key) : undefined, aboutServiceSlugs: [],
        }),
        breadcrumbs(siteUrl, [
          { name: brand, path: routes.home(locale) },
          { name: journalPage?.title ?? "", path: routes.journal(locale) },
          ...(category ? [{ name: category.name, path: routes.category(locale, category.slug) }] : []),
          { name: a.title, path },
        ]),
      ]} />
    </>
  );
}
