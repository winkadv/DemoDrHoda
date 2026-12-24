import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import type { Locale } from "@/lib/i18n/locales";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, itemList, webPage } from "@/lib/seo/jsonld";
import { offsetFor, pageCount, parsePageParam, PAGE_SIZE } from "@/lib/pagination";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { PostRow, tabLinks } from "@/components/sections/Later";
import { PageIntro, Pagination, Prose } from "@/components/templates/Inner";
import { wrap } from "@/components/c1/styles";
import { getSiteData } from "@/server/content/site";
import { seoContext } from "@/server/content/page";
import { redirectOrNotFound } from "@/server/content/redirects";
import * as c from "@/server/content/cached";

/** Shared by /journal, /journal/page/[n], /journal/category/[c] and /journal/category/[c]/page/[n]. */
async function resolve(locale: Locale, categorySlug: string | undefined, rawPage: string | undefined) {
  const parsed = parsePageParam(rawPage);
  const categories = await c.getCategories(locale);
  const category = categorySlug ? categories.find((x) => x.slug === decodeURIComponent(categorySlug)) : undefined;
  if (categorySlug && !category) return redirectOrNotFound(routes.category(locale, decodeURIComponent(categorySlug)));
  const base = (n: number) => (category ? routes.category(locale, category.slug, n) : routes.journal(locale, n));
  if (parsed.kind === "not-found") notFound();
  if (parsed.kind === "redirect-first") permanentRedirect(base(1));
  const page = parsed.page;
  const list = await c.getArticles(locale, category?.key ?? "", PAGE_SIZE, offsetFor(page));
  const pages = pageCount(list.total);
  if (page > pages) notFound();
  // Alternates: the other language's equivalent list page (category slugs are per language).
  const altFor = async (l: Locale) => {
    if (!category) return routes.journal(l, page);
    const other = (await c.getCategories(l)).find((x) => x.key === category.key);
    return other ? routes.category(l, other.slug, page) : routes.journal(l);
  };
  const alternates = { ar: await altFor("ar"), en: await altFor("en") };
  return { categories, category, page, pages, list, base, alternates };
}

export async function journalMetadata(locale: Locale, categorySlug?: string, rawPage?: string): Promise<Metadata> {
  const site = await getSiteData(locale);
  const [{ siteUrl, brand }, journalPage, r] = await Promise.all([seoContext(site), c.getPage("journal", locale), resolve(locale, categorySlug, rawPage)]);
  const title = [r.category?.name ?? journalPage?.metaTitle ?? journalPage?.title ?? "", r.page > 1 ? `${r.page}` : ""].filter(Boolean).join(" · ");
  return buildMetadata({ siteUrl, locale, alternates: r.alternates, brand, title, description: journalPage?.metaDescription ?? "", noindex: !r.list.items.length });
}

export async function JournalList({ locale, categorySlug, rawPage }: { locale: Locale; categorySlug?: string; rawPage?: string }) {
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, journalPage, r] = await Promise.all([seoContext(site), c.getPage("journal", locale), resolve(locale, categorySlug, rawPage)]);
  const j = site.sections.journal as { allTab: { ar: string; en: string } };
  const ui = site.ui;
  const path = r.base(r.page);
  const items = r.list.items;
  const title = r.category?.name ?? journalPage?.title ?? "";
  const current = (active: boolean) => (active ? ("page" as const) : undefined);

  return (
    <>
      <SiteShell site={site} onHome={false} alternates={r.alternates}>
        <PageIntro locale={locale} eyebrow={brand} title={title} lead={journalPage?.metaDescription} />
        {!items.length ? <Prose locale={locale} paragraphs={[locale === "ar" ? "سننشر المقالات هنا قريبًا." : "Articles will be published here soon."]} /> : <section className="c1-journal pb-section">
          <div className={wrap}>
            <nav className={tabLinks} aria-label={title}>
              <a href={routes.journal(locale)} aria-current={current(!r.category)}><span className={locale}>{j.allTab[locale]}</span></a>
              {r.categories.map((cat) => <a key={cat.key} href={routes.category(locale, cat.slug)} aria-current={current(r.category?.key === cat.key)}><span className={locale}>{cat.name}</span></a>)}
            </nav>
            <ul className="c1-posts mt-[56px] [border-top:1px_solid_var(--teal-15)]">
              {items.map((a) => <PostRow key={a.id} site={site} article={a} categories={r.categories} />)}
            </ul>
            <Pagination locale={locale} page={r.page} pages={r.pages} href={r.base} labels={{ previous: ui["pagination.previous"] ?? "", next: ui["pagination.next"] ?? "", label: ui["pagination.label"] ?? "" }} />
          </div>
        </section>}
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, title, locale, "CollectionPage"),
        itemList(siteUrl, items.map((a) => ({ path: routes.article(locale, a.slug), name: a.title }))),
        breadcrumbs(siteUrl, [
          { name: brand, path: routes.home(locale) },
          { name: journalPage?.title ?? "", path: routes.journal(locale) },
          ...(r.category ? [{ name: r.category.name, path: routes.category(locale, r.category.slug) }] : []),
        ]),
      ]} />
    </>
  );
}
