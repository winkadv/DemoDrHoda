import { routes } from "@/lib/routes";
import type { Locale } from "@/lib/i18n/locales";

/**
 * Navigation targets (plan 4.5, decision 6): an item goes to its dedicated page when that page
 * exists; otherwise to its homepage section. On the homepage, section targets stay in-page anchors
 * (#c1-about), exactly as in the reference.
 */
export const PAGE_ROUTES: Partial<Record<string, (l: Locale) => string>> = {
  about: routes.about,
  techniques: routes.techniques,
  quiz: routes.quiz,
  process: routes.process,
  results: (l) => routes.results(l),
  book: routes.book,
  journal: (l) => routes.journal(l),
  clinics: routes.clinics,
  faq: routes.faq,
};

export const SECTION_ANCHORS: Record<string, string> = {
  about: "c1-about",
  techniques: "c1-index",
  quiz: "c1-quiz",
  process: "c1-process",
  results: "c1-results",
  journal: "c1-journal",
  clinics: "c1-clinics",
  faq: "c1-faq",
};

export interface NavTarget { targetType: "entity" | "path" | "anchor"; targetRef: string }

export function navHref(item: NavTarget, locale: Locale, onHome: boolean, techniqueSlugs: Record<string, Partial<Record<Locale, string>>> = {}): string {
  if (item.targetType === "entity") {
    const [kind, key] = item.targetRef.split(":");
    if (kind === "technique" && key) {
      const slug = techniqueSlugs[key]?.[locale];
      return slug ? routes.technique(locale, slug) : routes.techniques(locale);
    }
    return routes.home(locale);
  }
  if (item.targetType === "anchor") return onHome ? `#${item.targetRef}` : `${routes.home(locale)}#${item.targetRef}`;
  const page = PAGE_ROUTES[item.targetRef];
  if (page) return page(locale);
  const anchor = SECTION_ANCHORS[item.targetRef] ?? item.targetRef;
  return onHome ? `#${anchor}` : `${routes.home(locale)}#${anchor}`;
}

/** Menu items minus those pointing at the given pages or homepage sections. */
export function withoutTargets<T extends NavTarget>(items: T[], keys: string[]): T[] {
  const hidden = new Set(keys.flatMap((k) => [k, SECTION_ANCHORS[k]]));
  return items.filter((n) => n.targetType === "entity" || !hidden.has(n.targetRef.replace(/^#/, "")));
}
