import type { Metadata } from "next";
import { redirectOrNotFound } from "@/server/content/redirects";
import type { Locale } from "@/lib/i18n/locales";
import { routes } from "@/lib/routes";
import { mediaSrc } from "@/lib/media-url";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, faqPage, ids, service, webPage } from "@/lib/seo/jsonld";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { EliteShot } from "@/components/sections/Elite";
import { FaqSection, PostRow, Results } from "@/components/sections/Later";
import { CredsStrip, TechniqueLinks } from "@/components/templates/Inner";
import { btn, flip, link, wrap } from "@/components/c1/styles";
import { fill, makeT } from "@/components/c1/t";
import { Icon } from "@/components/c1/icons";
import { getSiteData, type SiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import * as c from "@/server/content/cached";

export const revalidate = 86400;
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ locale: string; slug: string }> };

async function load(params: Props["params"]) {
  const { slug } = await params;
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const technique = site.techniques.find((x) => x.slug === decodeURIComponent(slug));
  if (!technique) return redirectOrNotFound(routes.technique(locale, decodeURIComponent(slug)));
  const slugs = (await c.getTechniqueSlugs())[technique.key] ?? {};
  const alternates = Object.fromEntries(Object.entries(slugs).map(([l, s]) => [l, routes.technique(l as Locale, s!)])) as Partial<Record<Locale, string>>;
  return { locale, site, technique, alternates };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, site, technique, alternates } = await load(params);
  const { siteUrl, brand } = await seoContext(site);
  return buildMetadata({ siteUrl, locale, alternates, brand, title: technique.metaTitle ?? `${technique.brandName} (${technique.name})`, description: technique.metaDescription ?? technique.summary ?? technique.description, type: "website", image: heroImage(site, technique.heroMediaId) });
}

const heroImage = (site: SiteData, id: string | null) => {
  const fallback = (site.sections.shot as { imageId: string }).imageId;
  const m = site.media[id ?? fallback] ?? site.media[fallback];
  return m ? mediaSrc(m.key) : undefined;
};

export default async function TechniquePage({ params }: Props) {
  const { locale, site, technique: x, alternates } = await load(params);
  const t = makeT(locale);
  const L = (s: string) => ({ ar: s, en: s });
  const [{ siteUrl, graph, brand }, highlights, relations, faqs, testimonials, techniquesPage, articles, articleLinks, categories, faqPageRow, clinicsPage] = await Promise.all([
    seoContext(site), c.getTechniqueHighlights(), c.getTechniqueRelations(), c.getFaqs(locale, false), c.getTestimonials(false), c.getPage("techniques", locale),
    c.getArticles(locale, "", 0, 0), c.getArticleTechniques(), c.getCategories(locale), c.getPage("faq", locale), c.getPage("clinics", locale),
  ]);
  // Articles about this technique (plan 3.4), newest first.
  const relatedArticles = articles.items.filter((a) => articleLinks.some((l) => l.articleId === a.articleId && l.techniqueId === x.id)).slice(0, 5);
  const cmp = site.sections.compare as { headers: { ar: string; en: string }[]; quizLink: { ar: string; en: string } };
  const quizLink = cmp.quizLink;
  const path = routes.technique(locale, x.slug);
  const order = site.techniques;
  const i = order.findIndex((o) => o.id === x.id);
  const others = order.filter((o) => o.id !== x.id);
  const related = relations.filter((r) => r.techniqueId === x.id).map((r) => order.find((o) => o.id === r.relatedId)).filter(Boolean) as typeof order;
  const builtOn = relations.filter((r) => r.techniqueId === x.id && r.kind === "builds_on").map((r) => order.find((o) => o.id === r.relatedId)).filter(Boolean) as typeof order;
  const ownFaqs = faqs.filter((f) => f.techniqueId === x.id);
  const reviews = testimonials.filter((r) => r.techniqueKey === x.key);
  const conditions = x.key === "less" ? site.conditions.filter((cnd) => cnd.isChronic && cnd.key !== "thyroid").map((cnd) => cnd.label.en) : [];
  const titleWords = x.brandName.split(" ");
  const lvl = <span className="c1-lvl inline-flex gap-[4px] [&_i]:w-[10px] [&_i]:h-[10px] [&_i]:[border:1px_solid_var(--teal)] [&_i.on]:bg-teal" aria-label={fill(site.ui["compare.intensity"] ?? "{n} of 3", { n: x.intensity }, locale)}>{[1, 2, 3].map((n) => <i key={n} className={n <= x.intensity ? "on" : undefined} />)}</span>;

  return (
    <>
      <SiteShell site={site} onHome={false} alternates={alternates as Record<Locale, string>}>
        <EliteShot
          site={site}
          as="h1"
          id="technique"
          content={{ label: L(x.tag), titleLines: titleWords.length > 1 ? [titleWords[0]!, titleWords.slice(1).join(" ")] : titleWords, lead: L(x.lead ?? x.description), imageId: x.heroMediaId ?? (site.sections.shot as { imageId: string }).imageId }}
          highlights={highlights.filter((h) => h.techniqueId === x.id)}
        />
        <CredsStrip locale={locale} label={x.brandName} items={[
          { k: cmp.headers[1]!, v: t(L(x.bestSuitedFor)) },
          { k: cmp.headers[2]!, v: t(L(x.goal)) },
          { k: cmp.headers[3]!, v: lvl },
          { k: cmp.headers[5]!, v: t(L(x.chronicConditions === "suitable" ? site.ui["compare.yes"] ?? "" : site.ui["compare.chronic.after_assessment"] ?? "")) },
        ]} />
        <section className="c1-about c1-sec py-section">
          <div className={`${wrap} grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-[clamp(40px,7vw,120px)] [align-items:start] max-860:grid-cols-[1fr]`}>
            <div>
              <p className="c1-about__lead text-[clamp(20px,1.7vw,24px)] leading-[1.55] font-[300] text-teal-ink max-w-[40ch]">{t(L(x.description))}</p>
              {builtOn.map((b) => <p key={b.id} className="mt-[20px]"><a className={link.base} href={routes.technique(locale, b.slug)}>{t(L(b.brandName))}<Icon name="arrow-right" className={flip} /></a></p>)}
            </div>
            <div>
              {x.bullets.length > 0 && <ul className="text-[15px] leading-[2] opacity-[.8] [&_li]:before:content-['+_'] [&_li]:before:text-teal">{x.bullets.map((b, k) => <li key={k}>{t(L(b))}</li>)}</ul>}
              <div className="mt-[40px] flex flex-wrap gap-[28px] items-center">
                <button className={btn.base} data-book data-tech={x.key}>{t((site.settings.chrome as { nav: { book: { ar: string; en: string } } }).nav.book)}<Icon name="arrow-right" className={flip} /></button>
                <a className={link.base} href={routes.compare(locale)}>{t(cmp.headers[0]!)}</a>
                <a className={link.base} href={routes.quiz(locale)}>{t(quizLink)}</a>
              </div>
              {/* Suitable with chronic conditions: point to the questions and the clinics (plan 3.4). */}
              {x.chronicConditions === "suitable" && (
                <div className="mt-[20px] flex flex-wrap gap-[28px] items-center">
                  <a className={link.base} href={routes.faq(locale)}>{t(L(faqPageRow?.title ?? ""))}<Icon name="arrow-right" className={flip} /></a>
                  <a className={link.base} href={routes.clinics(locale)}>{t(L(clinicsPage?.title ?? ""))}<Icon name="arrow-right" className={flip} /></a>
                </div>
              )}
            </div>
          </div>
        </section>
        {relatedArticles.length > 0 && (
          <section className="c1-journal pb-section">
            <div className={wrap}>
              <ul className="c1-posts [border-top:1px_solid_var(--teal-15)]">{relatedArticles.map((a) => <PostRow key={a.id} site={site} article={a} categories={categories} />)}</ul>
            </div>
          </section>
        )}
        {reviews.length > 0 && <Results site={site} testimonials={reviews} allHref={routes.results(locale)} />}
        {ownFaqs.length > 0 && <FaqSection site={site} faqs={ownFaqs} />}
        <section className="c1-index pb-section">
          <div className={wrap}>
            <h2 className="text-[clamp(34px,4vw,60px)] font-[300] tracking-[-.03em] text-teal max-w-[18ch] leading-[1.1] ar:leading-[1.5] mb-[48px]">{t(L(site.ui["technique.others"] ?? ""))}</h2>
            <TechniqueLinks locale={locale} items={others.map((o) => ({ key: o.key, href: routes.technique(locale, o.slug), brandName: o.brandName, tag: o.tag }))} />
            <nav className="mt-[40px] flex justify-between gap-[24px] flex-wrap" aria-label={techniquesPage?.title ?? ""}>
              {i > 0 ? <a className={link.base} href={routes.technique(locale, order[i - 1]!.slug)} rel="prev"><Icon name="arrow-left" className={flip} />{order[i - 1]!.brandName}</a> : <span />}
              {i < order.length - 1 && <a className={link.base} href={routes.technique(locale, order[i + 1]!.slug)} rel="next">{order[i + 1]!.brandName}<Icon name="arrow-right" className={flip} /></a>}
            </nav>
          </div>
        </section>
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, `${x.brandName} (${x.name})`, locale, "MedicalWebPage", { about: { "@id": ids.service(siteUrl, x.slug) }, mainEntity: { "@id": ids.service(siteUrl, x.slug) }, audience: { "@type": "Patient" }, ...(x.reviewedAt ? { lastReviewed: String(x.reviewedAt), reviewedBy: { "@id": ids.person(siteUrl) } } : {}) }),
        service({
          siteUrl, key: x.key, slug: x.slug, path, brandName: x.brandName, localName: x.name, description: x.summary ?? x.description,
          serviceType: x.serviceType, category: x.tag, relatedKeys: related.map((r) => r.slug), healthConditions: conditions,
          clinicKeys: site.clinics.map((cl) => cl.slug), areaServed: site.clinics.map((cl) => cl.shortName), image: heroImage(site, x.heroMediaId),
        }),
        ...(ownFaqs.length ? [faqPage(siteUrl, path, locale, ownFaqs.map((f) => ({ question: f.question, answer: f.shortAnswer })))] : []),
        breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: techniquesPage?.title ?? "", path: routes.techniques(locale) }, { name: x.brandName, path }]),
      ]} />
    </>
  );
}
