import type { Metadata } from "next";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, ids, webPage } from "@/lib/seo/jsonld";
import { SiteShell } from "@/components/layout/SiteShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { QuizSection } from "@/components/features/quiz/QuizSection";
import { PageIntro } from "@/components/templates/Inner";
import { getSiteData } from "@/server/content/site";
import { localeFrom, seoContext } from "@/server/content/page";
import { quizProps } from "@/server/content/quiz";
import * as c from "@/server/content/cached";

export const revalidate = 86400;
type Props = { params: Promise<{ locale: string }> };
const alternates = { ar: routes.quiz("ar"), en: routes.quiz("en") };

/** "Which Elite suits me?" (plan 3.2): the homepage quiz, same editable rules. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, brand }, page] = await Promise.all([seoContext(site), c.getPage("quiz", locale)]);
  return buildMetadata({ siteUrl, locale, alternates, brand, title: page?.metaTitle ?? page?.title ?? "", description: page?.metaDescription ?? "" });
}

export default async function QuizPage({ params }: Props) {
  const locale = await localeFrom(params);
  const site = await getSiteData(locale);
  const [{ siteUrl, graph, brand }, page, techniquesPage, quiz] = await Promise.all([seoContext(site), c.getPage("quiz", locale), c.getPage("techniques", locale), quizProps(site)]);
  const path = routes.quiz(locale);
  return (
    <>
      <SiteShell site={site} onHome={false} alternates={alternates}>
        <PageIntro locale={locale} eyebrow={techniquesPage?.title ?? brand} title={page?.title ?? ""} />
        <QuizSection {...quiz} />
      </SiteShell>
      <JsonLd nodes={[
        ...graph,
        webPage(siteUrl, path, page?.title ?? "", locale, "WebPage", {
          ...(page?.metaDescription ? { description: page.metaDescription } : {}),
          about: site.techniques.map((x) => ({ "@id": ids.service(siteUrl, x.slug) })),
        }),
        breadcrumbs(siteUrl, [{ name: brand, path: routes.home(locale) }, { name: techniquesPage?.title ?? "", path: routes.techniques(locale) }, { name: page?.title ?? "", path }]),
      ]} />
    </>
  );
}
