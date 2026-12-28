/**
 * Read models (plan 8.9). Pure functions taking a Drizzle handle so integration tests can call them;
 * the Next.js cached wrappers ("use cache" + cacheTag) live in src/server/cached.
 * Archived rows are always excluded.
 */
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as s from "../db/schema";
import type { Locale } from "@/lib/i18n/locales";
import type { QuizDefinition } from "@/lib/quiz-engine";

export type Db = NodePgDatabase<typeof s>;

export async function loadClinics(db: Db, locale: Locale) {
  const rows = await db
    .select({ clinic: s.clinic, t: s.clinicTranslation })
    .from(s.clinic)
    .innerJoin(s.clinicTranslation, and(eq(s.clinicTranslation.clinicId, s.clinic.id), eq(s.clinicTranslation.locale, locale)))
    .where(and(isNull(s.clinic.archivedAt), eq(s.clinic.status, "published")))
    .orderBy(asc(s.clinic.sort));
  const ids = rows.map((r) => r.clinic.id);
  const hours = ids.length ? await db.select().from(s.clinicHours).where(and(inArray(s.clinicHours.clinicId, ids), isNull(s.clinicHours.archivedAt))) : [];
  const closures = ids.length ? await db.select().from(s.clinicClosure).where(and(inArray(s.clinicClosure.clinicId, ids), isNull(s.clinicClosure.archivedAt))) : [];
  return rows.map(({ clinic, t }) => ({
    ...clinic,
    ...t,
    id: clinic.id,
    hours: hours.filter((h) => h.clinicId === clinic.id).sort((a, b) => a.weekday - b.weekday),
    closures: closures.filter((c) => c.clinicId === clinic.id).map((c) => c.date),
  }));
}

export async function loadTechniques(db: Db, locale: Locale) {
  return db
    .select({ technique: s.technique, t: s.techniqueTranslation })
    .from(s.technique)
    .innerJoin(s.techniqueTranslation, and(eq(s.techniqueTranslation.techniqueId, s.technique.id), eq(s.techniqueTranslation.locale, locale)))
    .where(and(isNull(s.technique.archivedAt), eq(s.technique.status, "published")))
    .orderBy(asc(s.technique.sort))
    .then((rows) => rows.map(({ technique, t }) => ({ ...technique, ...t, id: technique.id })));
}

/** The editable quiz as the engine's definition plus display data (plan 9.4). */
export async function loadQuiz(db: Db) {
  const questions = await db.select().from(s.quizQuestion).where(isNull(s.quizQuestion.archivedAt)).orderBy(asc(s.quizQuestion.sort));
  const options = await db.select().from(s.quizOption).where(isNull(s.quizOption.archivedAt)).orderBy(asc(s.quizOption.sort));
  const outcomes = await db.select({ o: s.quizOutcome, key: s.technique.key }).from(s.quizOutcome).innerJoin(s.technique, eq(s.technique.id, s.quizOutcome.techniqueId)).where(isNull(s.quizOutcome.archivedAt));
  const rules = await db.select().from(s.quizRule).where(isNull(s.quizRule.archivedAt)).orderBy(asc(s.quizRule.priority));
  const conditions = await db.select().from(s.quizRuleCondition);
  const [setting] = await db.select().from(s.quizSetting).where(eq(s.quizSetting.key, "default"));
  if (!setting) throw new Error("Quiz has no default outcome");
  const definition: QuizDefinition = {
    questions: questions.map((q) => ({ id: q.id, options: options.filter((o) => o.questionId === q.id).map((o) => ({ id: o.id })) })),
    rules: rules.map((r) => ({ id: r.id, outcomeId: r.outcomeId, match: r.match, conditions: conditions.filter((c) => c.ruleId === r.id).map((c) => ({ questionId: c.questionId, optionIds: c.optionIds })) })),
    defaultOutcomeId: setting.defaultOutcomeId,
  };
  return {
    definition,
    questions: questions.map((q) => ({ id: q.id, text: q.text, options: options.filter((o) => o.questionId === q.id).map((o) => ({ id: o.id, label: o.label })) })),
    outcomes: Object.fromEntries(outcomes.map(({ o, key }) => [o.id, { techniqueKey: key, promise: o.promise, why: o.why }])),
  };
}

export async function loadUiStrings(db: Db, locale: Locale): Promise<Record<string, string>> {
  const rows = await db.select().from(s.uiString);
  return Object.fromEntries(rows.map((r) => [r.key, r[locale]]));
}

export async function loadSettings(db: Db): Promise<Record<string, unknown>> {
  const rows = await db.select().from(s.setting);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function loadPageSections(db: Db, pageKey: string) {
  const [page] = await db.select().from(s.page).where(and(eq(s.page.key, pageKey), isNull(s.page.archivedAt)));
  if (!page) return [];
  return db
    .select()
    .from(s.pageSection)
    .where(and(eq(s.pageSection.pageId, page.id), eq(s.pageSection.visible, true), isNull(s.pageSection.archivedAt)))
    .orderBy(asc(s.pageSection.sort));
}

/* ------------------------------------------------------------------ Phase 3 read models */

export type MediaItem = { id: string; key: string; width: number; height: number; alt: string };

export async function loadMedia(db: Db, locale: Locale): Promise<Record<string, MediaItem>> {
  const rows = await db
    .select({ m: s.media, alt: s.mediaTranslation.alt })
    .from(s.media)
    .leftJoin(s.mediaTranslation, and(eq(s.mediaTranslation.mediaId, s.media.id), eq(s.mediaTranslation.locale, locale)))
    .where(and(isNull(s.media.archivedAt), eq(s.media.bucket, "public")));
  return Object.fromEntries(rows.map(({ m, alt }) => [m.id, { id: m.id, key: m.r2Key, width: m.width, height: m.height, alt: alt ?? "" }]));
}

export async function loadTechniqueHighlights(db: Db) {
  return db.select().from(s.techniqueHighlight).where(isNull(s.techniqueHighlight.archivedAt)).orderBy(asc(s.techniqueHighlight.sort));
}

export async function loadTechniqueRelations(db: Db) {
  return db.select().from(s.techniqueRelation);
}

/** Both translations of every technique, for alternates (hreflang) and the language switch. */
export async function loadTechniqueSlugs(db: Db) {
  const rows = await db.select({ key: s.technique.key, locale: s.techniqueTranslation.locale, slug: s.techniqueTranslation.slug })
    .from(s.technique).innerJoin(s.techniqueTranslation, eq(s.techniqueTranslation.techniqueId, s.technique.id))
    .where(and(isNull(s.technique.archivedAt), eq(s.technique.status, "published")));
  const out: Record<string, Partial<Record<Locale, string>>> = {};
  for (const r of rows) (out[r.key] ??= {})[r.locale] = r.slug;
  return out;
}

export async function loadProcessSteps(db: Db) {
  return db.select().from(s.processStep).where(isNull(s.processStep.archivedAt)).orderBy(asc(s.processStep.sort));
}

export async function loadTestimonials(db: Db, opts: { homeOnly?: boolean } = {}) {
  const rows = await db
    .select({ t: s.testimonial, techniqueKey: s.technique.key, brandName: s.technique.brandName })
    .from(s.testimonial)
    .leftJoin(s.technique, and(eq(s.technique.id, s.testimonial.techniqueId), isNull(s.technique.archivedAt)))
    .where(and(isNull(s.testimonial.archivedAt), eq(s.testimonial.status, "published")))
    .orderBy(asc(s.testimonial.sort));
  return rows.filter((r) => !opts.homeOnly || r.t.showOnHome).map(({ t, techniqueKey, brandName }) => ({ ...t, techniqueKey, brandName }));
}

/** Published before/after images. The image row comes along, so an archived image hides its result. */
export async function loadResults(db: Db) {
  return db
    .select({ id: s.resultCase.id, key: s.media.r2Key, width: s.media.width, height: s.media.height })
    .from(s.resultCase)
    .innerJoin(s.media, and(eq(s.media.id, s.resultCase.posterMediaId), isNull(s.media.archivedAt), eq(s.media.bucket, "public")))
    .where(and(isNull(s.resultCase.archivedAt), eq(s.resultCase.status, "published")))
    .orderBy(asc(s.resultCase.sort), desc(s.resultCase.createdAt));
}

export async function loadHealthConditions(db: Db) {
  return db.select().from(s.healthCondition).where(isNull(s.healthCondition.archivedAt)).orderBy(asc(s.healthCondition.sort));
}

export async function loadNav(db: Db) {
  return db.select().from(s.navItem).where(isNull(s.navItem.archivedAt)).orderBy(asc(s.navItem.location), asc(s.navItem.sort));
}

export async function loadCategories(db: Db, locale: Locale) {
  return db
    .select({ key: s.articleCategory.key, id: s.articleCategory.id, slug: s.articleCategoryTranslation.slug, name: s.articleCategoryTranslation.name })
    .from(s.articleCategory)
    .innerJoin(s.articleCategoryTranslation, and(eq(s.articleCategoryTranslation.categoryId, s.articleCategory.id), eq(s.articleCategoryTranslation.locale, locale)))
    .where(isNull(s.articleCategory.archivedAt))
    .orderBy(asc(s.articleCategory.sort));
}

/** Published articles in a locale, newest first; featured first on the homepage list. */
export async function loadArticles(db: Db, locale: Locale, opts: { categoryKey?: string; limit?: number; offset?: number } = {}) {
  const now = new Date();
  const rows = await db
    .select({ a: s.article, t: s.articleTranslation, categoryKey: s.articleCategory.key })
    .from(s.article)
    .innerJoin(s.articleTranslation, and(eq(s.articleTranslation.articleId, s.article.id), eq(s.articleTranslation.locale, locale)))
    .innerJoin(s.articleCategory, eq(s.articleCategory.id, s.article.categoryId))
    .where(and(isNull(s.article.archivedAt), eq(s.articleTranslation.status, "published")));
  const list = rows
    .filter((r) => !r.t.publishedAt || r.t.publishedAt <= now)
    .filter((r) => !opts.categoryKey || r.categoryKey === opts.categoryKey)
    .sort((x, y) => Number(y.a.featured) - Number(x.a.featured) || (y.t.publishedAt?.getTime() ?? 0) - (x.t.publishedAt?.getTime() ?? 0) || x.a.id.localeCompare(y.a.id))
    .map(({ a, t, categoryKey }) => ({ ...t, id: a.id, articleId: a.id, featured: a.featured, isSample: a.isSample, coverMediaId: a.coverMediaId, categoryKey, authorId: a.authorId }));
  const offset = opts.offset ?? 0;
  return { total: list.length, items: opts.limit ? list.slice(offset, offset + opts.limit) : list.slice(offset) };
}

export async function loadArticleBySlug(db: Db, locale: Locale, slug: string) {
  const { items } = await loadArticles(db, locale);
  const item = items.find((a) => a.slug === slug);
  if (!item) return null;
  const all = await db.select({ locale: s.articleTranslation.locale, slug: s.articleTranslation.slug, status: s.articleTranslation.status })
    .from(s.articleTranslation).where(eq(s.articleTranslation.articleId, item.articleId));
  const alternates = Object.fromEntries(all.filter((x) => x.status === "published").map((x) => [x.locale, x.slug])) as Partial<Record<Locale, string>>;
  return { ...item, alternates };
}

export async function loadFaqs(db: Db, locale: Locale, opts: { homeOnly?: boolean } = {}) {
  const rows = await db
    .select({ f: s.faq, t: s.faqTranslation })
    .from(s.faq)
    .innerJoin(s.faqTranslation, and(eq(s.faqTranslation.faqId, s.faq.id), eq(s.faqTranslation.locale, locale)))
    .where(and(isNull(s.faq.archivedAt), eq(s.faqTranslation.status, "published")))
    .orderBy(asc(s.faq.sort));
  return rows.filter((r) => !opts.homeOnly || r.f.showOnHome).map(({ f, t }) => ({ ...t, id: f.id, faqId: f.id, techniqueId: f.techniqueId, clinicId: f.clinicId, primaryPage: f.primaryPage, hasPage: f.hasPage }));
}

export async function loadPage(db: Db, key: string, locale: Locale) {
  const [row] = await db
    .select({ p: s.page, t: s.pageTranslation })
    .from(s.page)
    .innerJoin(s.pageTranslation, and(eq(s.pageTranslation.pageId, s.page.id), eq(s.pageTranslation.locale, locale)))
    .where(and(eq(s.page.key, key), isNull(s.page.archivedAt), eq(s.page.status, "published")));
  return row ? { ...row.t, key: row.p.key } : null;
}

/** Which techniques each article is about (plan 3.4: technique pages list their articles). */
export async function loadArticleTechniques(db: Db) {
  return db.select({ articleId: s.articleTechnique.articleId, techniqueId: s.articleTechnique.techniqueId }).from(s.articleTechnique);
}

/** Active redirects (old slugs and moved pages), keyed by the old path. */
export async function loadRedirects(db: Db): Promise<Record<string, { to: string; status: number }>> {
  const rows = await db.select().from(s.redirect).where(isNull(s.redirect.archivedAt));
  return Object.fromEntries(rows.map((r) => [r.fromPath, { to: r.toPath, status: r.status }]));
}

export async function loadPerson(db: Db, key: string, locale: Locale) {
  const [row] = await db
    .select({ p: s.person, t: s.personTranslation })
    .from(s.person)
    .innerJoin(s.personTranslation, and(eq(s.personTranslation.personId, s.person.id), eq(s.personTranslation.locale, locale)))
    .where(eq(s.person.key, key));
  if (!row) return null;
  const credentials = await db.select().from(s.credential).where(and(eq(s.credential.personId, row.p.id), isNull(s.credential.archivedAt))).orderBy(asc(s.credential.sort));
  return { ...row.t, id: row.p.id, imageId: row.p.imageId, sameAs: row.p.sameAs ?? [], credentials };
}
