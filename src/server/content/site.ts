import "server-only";
import type { Locale } from "@/lib/i18n/locales";
import { withoutTargets } from "@/lib/nav";
import * as c from "./cached";

/** Section content as stored in page_section.content (shapes from the reference extractor). */
export type SectionMap = Record<string, Record<string, unknown>>;

/** Everything the shared chrome needs on every page: header, menu, closing, footer, booking. */
export async function getSiteData(locale: Locale) {
  const [settings, ui, allNav, media, homeSections, techniques, techniqueSlugs, clinics, conditions, testimonials, results, articles] = await Promise.all([
    c.getSettings(), c.getUi(locale), c.getNav(), c.getMedia(locale), c.getSections("home"),
    c.getTechniques(locale), c.getTechniqueSlugs(), c.getClinics(locale), c.getConditions(),
    c.getTestimonials(false), c.getResults(), c.getArticles(locale, "", 1, 0),
  ]);
  const sections: SectionMap = Object.fromEntries(homeSections.map((s) => [s.type, s.content as Record<string, unknown>]));
  // Results and Journal leave the menus while they have nothing to show, and return with the first published item.
  const empty = [...(testimonials.length || results.length ? [] : ["results"]), ...(articles.total ? [] : ["journal"])];
  const nav = withoutTargets(allNav, empty);
  return { locale, settings, ui, nav, media, sections, techniques, techniqueSlugs, clinics, conditions };
}
export type SiteData = Awaited<ReturnType<typeof getSiteData>>;
