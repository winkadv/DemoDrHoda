import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/server/db/client";
import * as q from "@/server/queries";
import { tags } from "@/lib/cache-tags";
import type { Locale } from "@/lib/i18n/locales";

/**
 * Cached read models (plan 8.9, classic ISR). Every entry carries the tags from lib/cache-tags.ts;
 * revalidateTag(tag) refreshes the data and every page that rendered it.
 * Note: cached values are JSON, so Date fields arrive as ISO strings.
 */
const SAFETY_NET = 86_400; // one day, bounds staleness if an invalidation is ever missed

const cache = <A extends unknown[], R>(name: string, fn: (...a: A) => Promise<R>, tagList: (...a: A) => string[]) =>
  (...args: A) => unstable_cache(() => fn(...args), [name, ...args.map(String)], { tags: tagList(...args), revalidate: SAFETY_NET })();

export const getSettings = cache("settings", () => q.loadSettings(db()), () => [tags.settings]);
export const getUi = cache("ui", (l: Locale) => q.loadUiStrings(db(), l), () => [tags.uiStrings]);
export const getNav = cache("nav", () => q.loadNav(db()), () => [tags.nav]);
export const getMedia = cache("media", (l: Locale) => q.loadMedia(db(), l), () => ["media"]);
export const getSections = cache("sections", (pageKey: string) => q.loadPageSections(db(), pageKey), (k) => [tags.sections(k), tags.page(k)]);
export const getPage = cache("page", (key: string, l: Locale) => q.loadPage(db(), key, l), (k) => [tags.page(k)]);
export const getTechniques = cache("techniques", (l: Locale) => q.loadTechniques(db(), l), () => [tags.techniques, "media"]);
export const getTechniqueSlugs = cache("technique-slugs", () => q.loadTechniqueSlugs(db()), () => [tags.techniques]);
export const getTechniqueHighlights = cache("technique-highlights", () => q.loadTechniqueHighlights(db()), () => [tags.techniques]);
export const getTechniqueRelations = cache("technique-relations", () => q.loadTechniqueRelations(db()), () => [tags.techniques]);
export const getClinics = cache("clinics", (l: Locale) => q.loadClinics(db(), l), () => [tags.clinics]);
export const getProcessSteps = cache("process", () => q.loadProcessSteps(db()), () => [tags.process]);
export const getTestimonials = cache("testimonials", (homeOnly: boolean) => q.loadTestimonials(db(), { homeOnly }), () => [tags.testimonials]);
export const getResults = cache("results", () => q.loadResults(db()), () => [tags.results, "media"]);
export const getConditions = cache("conditions", () => q.loadHealthConditions(db()), () => ["conditions"]);
export const getQuiz = cache("quiz", () => q.loadQuiz(db()), () => [tags.quiz]);
export const getCategories = cache("categories", (l: Locale) => q.loadCategories(db(), l), () => [tags.articles]);
export const getArticles = cache(
  "articles",
  (l: Locale, categoryKey: string, limit: number, offset: number) => q.loadArticles(db(), l, { categoryKey: categoryKey || undefined, limit: limit || undefined, offset }),
  (_l, categoryKey) => [tags.articles, ...(categoryKey ? [tags.articleCategory(categoryKey)] : [])],
);
export const getArticle = cache("article", (l: Locale, slug: string) => q.loadArticleBySlug(db(), l, slug), () => [tags.articles]);
export const getFaqs = cache("faqs", (l: Locale, homeOnly: boolean) => q.loadFaqs(db(), l, { homeOnly }), () => [tags.faqs]);
export const getArticleTechniques = cache("article-techniques", () => q.loadArticleTechniques(db()), () => [tags.articles]);
export const getRedirects = cache("redirects", () => q.loadRedirects(db()), () => [tags.redirects]);
export const getPerson = cache("person", (key: string, l: Locale) => q.loadPerson(db(), key, l), (k) => [tags.person(k), "media"]);
