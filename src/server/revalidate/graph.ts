import { tags } from "@/lib/cache-tags";
import { routes } from "@/lib/routes";
import { LOCALES, type Locale } from "@/lib/i18n/locales";

/**
 * What to invalidate when content changes (plan 8.9): Next.js cache tags first, then the URLs
 * Cloudflare must purge (both languages). Slugs are passed in so this stays pure and testable.
 */
export type Change =
  | { type: "technique"; key: string; slugs: Record<Locale, string>; siblingSlugs: Record<Locale, string>[]; linkedArticles: { id: string; slugs: Partial<Record<Locale, string>> }[]; clinicSlugs: Record<Locale, string>[] }
  | { type: "clinic"; key: string; slugs: Record<Locale, string> }
  | { type: "faq"; id: string; slugs: Partial<Record<Locale, string>>; techniqueSlugs?: Record<Locale, string>; clinicSlugs?: Record<Locale, string> }
  | { type: "article"; id: string; slugs: Partial<Record<Locale, string>>; categoryKey: string; categorySlugs: Record<Locale, string> }
  | { type: "section"; pageKey: string }
  | { type: "settings" }
  | { type: "redirects" }
  | { type: "media" }
  | { type: "nav" }
  | { type: "testimonials" }
  | { type: "results" }
  | { type: "process" }
  | { type: "uiStrings" }
  | { type: "quiz" };

export interface Invalidation { tags: string[]; paths: string[] }

const both = (f: (l: Locale) => string) => LOCALES.map(f);

export function invalidationFor(change: Change): Invalidation {
  const t = new Set<string>();
  const p = new Set<string>();
  const add = (...paths: string[]) => paths.forEach((x) => p.add(x));
  const seo = () => { t.add(tags.sitemap); t.add(tags.llms); add("/sitemap.xml", "/llms.txt", "/llms-full.txt"); };

  switch (change.type) {
    case "technique":
      t.add(tags.technique(change.key)); t.add(tags.techniques); seo();
      for (const a of change.linkedArticles) {
        t.add(tags.article(a.id));
        for (const l of LOCALES) if (a.slugs[l]) add(routes.article(l, a.slugs[l]!));
      }
      add(...both(routes.home), ...both(routes.techniques), ...both(routes.compare), ...both(routes.quiz), ...both(routes.book));
      add(...both((l) => routes.technique(l, change.slugs[l])));
      for (const s of change.siblingSlugs) add(...both((l) => routes.technique(l, s[l])));
      for (const c of change.clinicSlugs) add(...both((l) => routes.clinic(l, c[l])));
      add(...both(routes.clinics));
      break;
    case "clinic":
      t.add(tags.clinic(change.key)); t.add(tags.clinics); seo();
      add(...both(routes.home), ...both(routes.clinics), ...both(routes.book), ...both((l) => routes.clinic(l, change.slugs[l])));
      break;
    case "faq":
      t.add(tags.faq(change.id)); t.add(tags.faqs); seo();
      add(...both(routes.home), ...both(routes.faq));
      for (const l of LOCALES) if (change.slugs[l]) add(routes.faqItem(l, change.slugs[l]!));
      if (change.techniqueSlugs) add(...both((l) => routes.technique(l, change.techniqueSlugs![l])));
      if (change.clinicSlugs) add(...both((l) => routes.clinic(l, change.clinicSlugs![l])));
      break;
    case "article":
      // "/*": the first or last article adds or removes the Journal menu link on every page.
      t.add(tags.article(change.id)); t.add(tags.articles); t.add(tags.articleCategory(change.categoryKey)); seo();
      add("/*", ...both(routes.home), ...both((l) => routes.journal(l)), ...both((l) => routes.category(l, change.categorySlugs[l])), ...both(routes.feed));
      for (const l of LOCALES) if (change.slugs[l]) add(routes.article(l, change.slugs[l]!));
      break;
    case "section":
      t.add(tags.sections(change.pageKey)); t.add(tags.page(change.pageKey));
      // The About, Process and Results pages render homepage sections (v0.5), so they refresh too.
      if (change.pageKey === "home") add(...both(routes.home), ...both(routes.about), ...both(routes.process), ...both((l) => routes.results(l)), ...both(routes.compare), ...both(routes.quiz), ...both(routes.techniques));
      break;
    case "redirects":
      t.add(tags.redirects);
      break;
    case "nav":
      // Menus are on every page.
      t.add(tags.nav);
      add("/*");
      break;
    case "media":
      // Images and alt texts appear on every page.
      t.add("media");
      add("/*");
      break;
    case "testimonials":
      // The first or last review also adds or removes the menu link, which is on every page ("/*").
      // Homepage section, the results pages and technique pages show testimonials (v0.5).
      t.add(tags.testimonials); seo();
      add("/*", ...both(routes.home), ...both((l) => routes.results(l)), ...both(routes.techniques));
      break;
    case "results":
      // Before/after images: new image rows, and the menu link that appears with the first one.
      t.add(tags.results); t.add("media"); seo();
      add("/*", ...both(routes.home), ...both((l) => routes.results(l)));
      break;
    case "process":
      t.add(tags.process);
      add(...both(routes.home), ...both(routes.process));
      break;
    case "settings":
    case "uiStrings":
    case "quiz":
      // Site-wide: everything that renders the shell. Cloudflare purges all HTML (plan 8.8).
      t.add(change.type === "settings" ? tags.settings : change.type === "uiStrings" ? tags.uiStrings : tags.quiz);
      add("/*");
      break;
  }
  return { tags: [...t].sort(), paths: [...p].sort() };
}
