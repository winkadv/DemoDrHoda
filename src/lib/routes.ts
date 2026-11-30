import type { Locale } from "@/lib/i18n/locales";

/** Every public URL is built here (plan 6.2). Paths only; absolute URLs come from lib/site-url. */
export const routes = {
  home: (l: Locale) => `/${l}`,
  about: (l: Locale) => `/${l}/about`,
  techniques: (l: Locale) => `/${l}/techniques`,
  technique: (l: Locale, slug: string) => `/${l}/techniques/${encodeURIComponent(slug)}`,
  compare: (l: Locale) => `/${l}/techniques/compare`,
  quiz: (l: Locale) => `/${l}/techniques/which-elite-suits-me`,
  process: (l: Locale) => `/${l}/process`,
  results: (l: Locale, page = 1) => (page > 1 ? `/${l}/results/page/${page}` : `/${l}/results`),
  clinics: (l: Locale) => `/${l}/clinics`,
  clinic: (l: Locale, slug: string) => `/${l}/clinics/${encodeURIComponent(slug)}`,
  journal: (l: Locale, page = 1) => (page > 1 ? `/${l}/journal/page/${page}` : `/${l}/journal`),
  category: (l: Locale, slug: string, page = 1) =>
    page > 1 ? `/${l}/journal/category/${encodeURIComponent(slug)}/page/${page}` : `/${l}/journal/category/${encodeURIComponent(slug)}`,
  article: (l: Locale, slug: string) => `/${l}/journal/${encodeURIComponent(slug)}`,
  faq: (l: Locale) => `/${l}/faq`,
  faqItem: (l: Locale, slug: string) => `/${l}/faq/${encodeURIComponent(slug)}`,
  book: (l: Locale) => `/${l}/book`,
  legal: (l: Locale, slug: "privacy" | "medical-disclaimer" | "editorial-policy") => `/${l}/${slug}`,
  sitemap: () => "/sitemap.xml",
  llms: () => "/llms.txt",
  llmsFull: () => "/llms-full.txt",
  feed: (l: Locale) => `/${l}/journal/feed.xml`,
} as const;

export const RESERVED_TECHNIQUE_SLUGS = ["compare", "which-elite-suits-me"] as const;
