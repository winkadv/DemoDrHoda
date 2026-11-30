import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n/locales";
import { routes } from "@/lib/routes";
import { mediaSrc } from "@/lib/media-url";
import { buildMetadata } from "@/lib/seo/metadata";
import { webPage, ids } from "@/lib/seo/jsonld";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { About, Credentials, Difference, Hero, Philosophy } from "@/components/sections/Story";
import { EliteIndex, EliteShot } from "@/components/sections/Elite";
import { Clinics, FaqSection, Journal, Process, Results } from "@/components/sections/Later";
import { QuizSection } from "@/components/features/quiz/QuizSection";
import { getSiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import { quizProps } from "@/server/content/quiz";
import * as c from "@/server/content/cached";

export const revalidate = 86400;

type Props = { params: Promise<{ locale: string }> };
const alternates = { ar: routes.home("ar"), en: routes.home("en") };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const { siteUrl, brand } = await seoContext(site);
  const page = await c.getPage("home", locale);
  const hero = site.sections.hero as { imageId: string };
  return buildMetadata({
    siteUrl, locale, alternates, brand, appendBrand: false,
    title: page?.metaTitle ?? brand,
    description: page?.metaDescription ?? "",
    image: site.media[hero.imageId] ? mediaSrc(site.media[hero.imageId]!.key) : undefined,
  });
}

export default async function HomePage({ params }: Props) {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, steps, testimonials, articles, categories, faqs, quiz, highlights] = await Promise.all([
    seoContext(site), c.getProcessSteps(), c.getTestimonials(true), c.getArticles(locale, "", 5, 0), c.getCategories(locale),
    c.getFaqs(locale, true), quizProps(site), c.getTechniqueHighlights(),
  ]);
  const shot = site.techniques.find((t) => t.isCore);

  return (
    <>
      <SiteShell site={site} onHome alternates={alternates}>
        <Hero site={site} />
        <Credentials site={site} />
        <About site={site} />
        <Philosophy site={site} />
        <Difference site={site} />
        <EliteShot site={site} content={site.sections.shot as never} highlights={highlights.filter((h) => h.techniqueId === shot?.id)} />
        <EliteIndex site={site} />
        <QuizSection {...quiz} />
        <Process site={site} steps={steps} />
        <Results site={site} testimonials={testimonials} allHref={routes.results(locale)} />
        <Clinics site={site} />
        <Journal site={site} articles={articles.items} categories={categories} />
        <FaqSection site={site} faqs={faqs} />
      </SiteShell>
      <JsonLd nodes={[...graph, webPage(siteUrl, routes.home(locale as Locale), brand, locale, "WebPage", { about: { "@id": ids.org(siteUrl) }, mainEntity: { "@id": ids.person(siteUrl) } })]} />
    </>
  );
}
