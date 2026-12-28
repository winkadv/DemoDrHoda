import { createHash } from "node:crypto";
import { and, asc, desc, eq, isNull, ne } from "drizzle-orm";
import * as s from "@/server/db/schema";
import type { Db } from "@/server/queries";
import { can, type Principal } from "@/server/rbac/principal";
import { audit } from "@/server/auth/accounts";
import { routes } from "@/lib/routes";
import type { Change } from "@/server/revalidate/graph";

/**
 * Website content in the admin (Phase 6c): reviews, articles, FAQs, site texts, page texts.
 * Every save writes a revision (all kept, plan 10.1); "delete" archives. Each function returns the
 * cache change to apply so the public pages refresh.
 */
export type Saved = { ok: true; id: string; change: Change } | { ok: false; error: string };
type L = { ar: string; en: string };

async function revision(db: Db, p: Principal, entityType: string, entityId: string, snapshot: unknown, locale: string | null = null) {
  await db.insert(s.revision).values({ entityType, entityId, locale, snapshot, authorId: p.userId });
}

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Paragraphs separated by an empty line (the Prose component renders them). */
export const toParagraphs = (text: string) => clean(text, 40_000).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);

/* ------------------------------------------------------------------ reviews (testimonials) */

export async function listTestimonialsAdmin(db: Db) {
  return db.select({ t: s.testimonial, brand: s.technique.brandName }).from(s.testimonial).leftJoin(s.technique, eq(s.technique.id, s.testimonial.techniqueId)).orderBy(asc(s.testimonial.sort), desc(s.testimonial.createdAt));
}

export interface TestimonialInput { quote: L; name: L; techniqueId: string | null; showOnHome: boolean; sort: number; isSample: boolean; beforeMediaId?: string | null; afterMediaId?: string | null; photoConsentDate?: string }

export async function saveTestimonial(db: Db, p: Principal, id: string | null, input: TestimonialInput): Promise<Saved> {
  if (!can(p, id ? "testimonial.edit" : "testimonial.create")) return { ok: false, error: "notFound" };
  const quote = { ar: clean(input.quote.ar, 1000), en: clean(input.quote.en, 1000) };
  const displayName = { ar: clean(input.name.ar, 80), en: clean(input.name.en, 80) };
  if (!quote.ar || !quote.en || !displayName.ar || !displayName.en) return { ok: false, error: "required" };
  const values = { quote, displayName, techniqueId: input.techniqueId || null, showOnHome: !!input.showOnHome, sort: Number.isFinite(input.sort) ? input.sort : 0, isSample: !!input.isSample };
  // Before/after photos: both or neither, public media only, and a signed photo consent for a real patient.
  const photos = { beforeMediaId: input.beforeMediaId || null, afterMediaId: input.afterMediaId || null };
  if (!photos.beforeMediaId !== !photos.afterMediaId) return { ok: false, error: "photosBoth" };
  let photoConsentRecordId: string | null = null;
  if (photos.beforeMediaId && photos.afterMediaId) {
    for (const mediaId of [photos.beforeMediaId, photos.afterMediaId]) {
      const [m] = await db.select({ id: s.media.id }).from(s.media).where(and(eq(s.media.id, mediaId), eq(s.media.bucket, "public"), isNull(s.media.archivedAt)));
      if (!m) return { ok: false, error: "notFound" };
    }
    const [current] = id ? await db.select().from(s.testimonial).where(eq(s.testimonial.id, id)) : [];
    const same = current?.beforeMediaId === photos.beforeMediaId && current?.afterMediaId === photos.afterMediaId;
    photoConsentRecordId = same ? current?.photoConsentRecordId ?? null : null;
    if (!input.isSample && !photoConsentRecordId) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.photoConsentDate ?? "")) return { ok: false, error: "photoConsentRequired" };
      const [c] = await db.insert(s.consentRecord).values({ subjectLabel: displayName.en, scope: "photo", signedOn: input.photoConsentDate! }).returning({ id: s.consentRecord.id });
      photoConsentRecordId = c!.id;
    }
  }
  Object.assign(values, photos, { photoConsentRecordId });
  let rowId = id;
  if (id) {
    const done = await db.update(s.testimonial).set(values).where(eq(s.testimonial.id, id)).returning({ id: s.testimonial.id });
    if (!done.length) return { ok: false, error: "notFound" };
  } else {
    const [row] = await db.insert(s.testimonial).values({ ...values, status: "draft" }).returning({ id: s.testimonial.id });
    rowId = row!.id;
  }
  await revision(db, p, "testimonial", rowId!, values);
  await audit(db, { actorId: p.userId, action: id ? "testimonial.updated" : "testimonial.created", entityType: "testimonial", entityId: rowId });
  return { ok: true, id: rowId!, change: { type: "testimonials" } };
}

/** Publishing a real review needs a consent record (plan 9.2: consent required to publish). */
export async function setTestimonialPublished(db: Db, p: Principal, id: string, publish: boolean, consentDate?: string): Promise<Saved> {
  if (!can(p, "testimonial.publish")) return { ok: false, error: "notFound" };
  const [row] = await db.select().from(s.testimonial).where(eq(s.testimonial.id, id));
  if (!row || row.archivedAt) return { ok: false, error: "notFound" };
  let consentRecordId = row.consentRecordId;
  if (publish && !row.isSample && !consentRecordId) {
    if (!consentDate || !/^\d{4}-\d{2}-\d{2}$/.test(consentDate)) return { ok: false, error: "consentRequired" };
    const [c] = await db.insert(s.consentRecord).values({ subjectLabel: row.displayName.en || row.displayName.ar, scope: "testimonial", signedOn: consentDate }).returning({ id: s.consentRecord.id });
    consentRecordId = c!.id;
  }
  await db.update(s.testimonial).set({ status: publish ? "published" : "draft", consentRecordId }).where(eq(s.testimonial.id, id));
  await audit(db, { actorId: p.userId, action: publish ? "testimonial.published" : "testimonial.unpublished", entityType: "testimonial", entityId: id });
  return { ok: true, id, change: { type: "testimonials" } };
}

export async function setTestimonialArchived(db: Db, p: Principal, id: string, archived: boolean, now = new Date()): Promise<Saved> {
  if (!can(p, "testimonial.delete")) return { ok: false, error: "notFound" };
  const done = await db.update(s.testimonial).set(archived ? { archivedAt: now, archivedBy: p.userId } : { archivedAt: null, archivedBy: null }).where(eq(s.testimonial.id, id)).returning({ id: s.testimonial.id });
  if (!done.length) return { ok: false, error: "notFound" };
  await audit(db, { actorId: p.userId, action: archived ? "testimonial.archived" : "testimonial.restored", entityType: "testimonial", entityId: id });
  return { ok: true, id, change: { type: "testimonials" } };
}

/* ------------------------------------------------------------------ before/after images (results) */

export async function listResultsAdmin(db: Db) {
  return db.select({ r: s.resultCase, key: s.media.r2Key, signedOn: s.consentRecord.signedOn }).from(s.resultCase)
    .innerJoin(s.media, eq(s.media.id, s.resultCase.posterMediaId))
    .leftJoin(s.consentRecord, eq(s.consentRecord.id, s.resultCase.consentRecordId))
    .orderBy(asc(s.resultCase.sort), desc(s.resultCase.createdAt));
}

/** One finished before/after image, published right away. Needs the photo consent date, no patient details. */
export async function addResult(db: Db, p: Principal, file: { bytes: Uint8Array; consentDate: string }, store: Parameters<typeof uploadMedia>[3]): Promise<Saved> {
  if (!can(p, "result.create") || !can(p, "result.publish")) return { ok: false, error: "notFound" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(file.consentDate)) return { ok: false, error: "photoConsentRequired" };
  const up = await uploadMedia(db, p, { bytes: file.bytes, altAr: "صورة قبل وبعد", altEn: "Before and after" }, store);
  if (!up.ok) return up;
  // The upload returns the existing row for a file seen before: it must be usable here, and not already a result.
  const [m] = await db.select({ id: s.media.id }).from(s.media).where(and(eq(s.media.id, up.id), eq(s.media.bucket, "public"), isNull(s.media.archivedAt)));
  if (!m) return { ok: false, error: "imageUnavailable" };
  const [used] = await db.select({ id: s.resultCase.id }).from(s.resultCase).where(eq(s.resultCase.posterMediaId, m.id));
  if (used) return { ok: false, error: "duplicateResult" };
  const [consent] = await db.insert(s.consentRecord).values({ subjectLabel: "before/after image", scope: "photo", signedOn: file.consentDate }).returning({ id: s.consentRecord.id });
  const [row] = await db.insert(s.resultCase).values({ posterMediaId: m.id, consentRecordId: consent!.id, status: "published", sort: await firstSort(db) }).returning({ id: s.resultCase.id });
  await audit(db, { actorId: p.userId, action: "result.created", entityType: "result", entityId: row!.id });
  return { ok: true, id: row!.id, change: { type: "results" } };
}

/** New images, and "show first", go before the current first one. */
async function firstSort(db: Db) {
  const [first] = await db.select({ sort: s.resultCase.sort }).from(s.resultCase).orderBy(asc(s.resultCase.sort)).limit(1);
  return first ? first.sort - 1 : 0;
}

export async function setResult(db: Db, p: Principal, id: string, to: "publish" | "unpublish" | "first" | "archive" | "restore", now = new Date()): Promise<Saved> {
  const needs = { publish: "result.publish", unpublish: "result.publish", first: "result.edit", archive: "result.delete", restore: "result.delete" } as const;
  if (!Object.hasOwn(needs, to) || !can(p, needs[to])) return { ok: false, error: "notFound" };
  const [row] = await db.select().from(s.resultCase).where(eq(s.resultCase.id, id));
  if (!row) return { ok: false, error: "notFound" };
  if (to === "publish" && !row.isSample && !row.consentRecordId) return { ok: false, error: "photoConsentRequired" };
  const values = to === "publish" ? { status: "published" as const } : to === "unpublish" ? { status: "draft" as const }
    : to === "first" ? { sort: await firstSort(db) }
      : to === "archive" ? { archivedAt: now, archivedBy: p.userId } : { archivedAt: null, archivedBy: null };
  await db.update(s.resultCase).set(values).where(eq(s.resultCase.id, id));
  await audit(db, { actorId: p.userId, action: `result.${to}`, entityType: "result", entityId: id });
  return { ok: true, id, change: { type: "results" } };
}

/* ------------------------------------------------------------------ articles */

export async function listArticlesAdmin(db: Db) {
  const articles = await db.select({ a: s.article, categoryKey: s.articleCategory.key }).from(s.article).innerJoin(s.articleCategory, eq(s.articleCategory.id, s.article.categoryId)).orderBy(desc(s.article.createdAt));
  const tr = await db.select().from(s.articleTranslation);
  return articles.map(({ a, categoryKey }) => ({ ...a, categoryKey, ar: tr.find((x) => x.articleId === a.id && x.locale === "ar") ?? null, en: tr.find((x) => x.articleId === a.id && x.locale === "en") ?? null }));
}

export async function getArticleAdmin(db: Db, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await listArticlesAdmin(db)).find((a) => a.id === id) ?? null;
}

export async function articleCategories(db: Db) {
  const cats = await db.select().from(s.articleCategory).where(isNull(s.articleCategory.archivedAt)).orderBy(asc(s.articleCategory.sort));
  const tr = await db.select().from(s.articleCategoryTranslation);
  return cats.map((c) => ({ id: c.id, key: c.key, name: { ar: tr.find((x) => x.categoryId === c.id && x.locale === "ar")?.name ?? c.key, en: tr.find((x) => x.categoryId === c.id && x.locale === "en")?.name ?? c.key }, slugs: { ar: tr.find((x) => x.categoryId === c.id && x.locale === "ar")?.slug ?? "", en: tr.find((x) => x.categoryId === c.id && x.locale === "en")?.slug ?? "" } }));
}

/** Authors with article.edit_own may edit only articles they created (first revision). */
async function mayEditArticle(db: Db, p: Principal, id: string) {
  if (can(p, "article.edit")) return true;
  if (!can(p, "article.edit_own")) return false;
  const [first] = await db.select().from(s.revision).where(and(eq(s.revision.entityType, "article"), eq(s.revision.entityId, id))).orderBy(asc(s.revision.createdAt)).limit(1);
  return first?.authorId === p.userId;
}

export interface ArticleSide { title: string; slug: string; excerpt: string; body: string; metaTitle: string; metaDescription: string }
export interface ArticleInput { categoryId: string; featured: boolean; isSample: boolean; coverMediaId: string | null; ar: ArticleSide; en: ArticleSide }

async function articleChange(db: Db, id: string): Promise<Change> {
  const [a] = await db.select({ categoryId: s.article.categoryId }).from(s.article).where(eq(s.article.id, id));
  const cat = (await articleCategories(db)).find((c) => c.id === a?.categoryId);
  const tr = await db.select({ locale: s.articleTranslation.locale, slug: s.articleTranslation.slug }).from(s.articleTranslation).where(eq(s.articleTranslation.articleId, id));
  return { type: "article", id, slugs: Object.fromEntries(tr.map((x) => [x.locale, x.slug])), categoryKey: cat?.key ?? "", categorySlugs: cat?.slugs ?? { ar: "", en: "" } };
}

export async function saveArticle(db: Db, p: Principal, id: string | null, input: ArticleInput, now = new Date()): Promise<Saved> {
  if (id ? !(await mayEditArticle(db, p, id)) : !can(p, "article.create")) return { ok: false, error: "notFound" };
  const cats = await articleCategories(db);
  if (!cats.some((c) => c.id === input.categoryId)) return { ok: false, error: "required" };
  const sides = { ar: input.ar, en: input.en };
  for (const l of ["ar", "en"] as const) {
    const sd = sides[l];
    if (!clean(sd.title, 200) || !SLUG.test(clean(sd.slug, 120))) return { ok: false, error: "badSlugOrTitle" };
    const [dupe] = await db.select({ id: s.articleTranslation.articleId }).from(s.articleTranslation).where(and(eq(s.articleTranslation.locale, l), eq(s.articleTranslation.slug, clean(sd.slug, 120)), id ? ne(s.articleTranslation.articleId, id) : undefined));
    if (dupe) return { ok: false, error: "slugTaken" };
  }
  let articleId = id;
  await db.transaction(async (tx) => {
    const base = { categoryId: input.categoryId, featured: !!input.featured, isSample: !!input.isSample, coverMediaId: input.coverMediaId || null };
    if (articleId) await tx.update(s.article).set(base).where(eq(s.article.id, articleId));
    else {
      const [person] = await tx.select({ id: s.person.id }).from(s.person).where(eq(s.person.isPrimary, true)).limit(1);
      const [fallback] = person ? [person] : await tx.select({ id: s.person.id }).from(s.person).limit(1);
      const [row] = await tx.insert(s.article).values({ ...base, authorId: fallback!.id }).returning({ id: s.article.id });
      articleId = row!.id;
    }
    for (const l of ["ar", "en"] as const) {
      const sd = sides[l];
      const paragraphs = toParagraphs(sd.body);
      const values = {
        title: clean(sd.title, 200), slug: clean(sd.slug, 120), excerpt: clean(sd.excerpt, 400) || null, body: { paragraphs }, bodyText: paragraphs.join("\n"),
        readingMinutes: Math.max(1, Math.round(paragraphs.join(" ").split(/\s+/).length / 200)), metaTitle: clean(sd.metaTitle, 120) || null, metaDescription: clean(sd.metaDescription, 300) || null,
        noindex: !!input.isSample, contentUpdatedAt: now,
      };
      const [existing] = await tx.select().from(s.articleTranslation).where(and(eq(s.articleTranslation.articleId, articleId!), eq(s.articleTranslation.locale, l)));
      if (existing) {
        // A published slug that changes keeps working: the old URL redirects (plan 3.6).
        if (existing.status === "published" && existing.slug !== values.slug) {
          const from = routes.article(l, existing.slug), to = routes.article(l, values.slug);
          const [r] = await tx.select().from(s.redirect).where(eq(s.redirect.fromPath, from));
          if (r) await tx.update(s.redirect).set({ toPath: to, archivedAt: null, archivedBy: null }).where(eq(s.redirect.id, r.id));
          else await tx.insert(s.redirect).values({ fromPath: from, toPath: to, status: 301, createdBy: p.userId });
        }
        await tx.update(s.articleTranslation).set(values).where(eq(s.articleTranslation.id, existing.id));
      } else {
        await tx.insert(s.articleTranslation).values({ ...values, articleId: articleId!, locale: l, status: "draft" });
      }
    }
  });
  await revision(db, p, "article", articleId!, input);
  await audit(db, { actorId: p.userId, action: id ? "article.updated" : "article.created", entityType: "article", entityId: articleId });
  return { ok: true, id: articleId!, change: await articleChange(db, articleId!) };
}

export async function setArticlePublished(db: Db, p: Principal, id: string, publish: boolean, now = new Date()): Promise<Saved> {
  if (!can(p, "article.publish")) return { ok: false, error: "notFound" };
  const tr = await db.select().from(s.articleTranslation).where(eq(s.articleTranslation.articleId, id));
  if (!tr.length) return { ok: false, error: "notFound" };
  for (const x of tr) await db.update(s.articleTranslation).set({ status: publish ? "published" : "draft", publishedAt: publish ? (x.publishedAt ?? now) : x.publishedAt }).where(eq(s.articleTranslation.id, x.id));
  await audit(db, { actorId: p.userId, action: publish ? "article.published" : "article.unpublished", entityType: "article", entityId: id });
  return { ok: true, id, change: await articleChange(db, id) };
}

export async function setArticleArchived(db: Db, p: Principal, id: string, archived: boolean, now = new Date()): Promise<Saved> {
  if (!can(p, "article.delete")) return { ok: false, error: "notFound" };
  const done = await db.update(s.article).set(archived ? { archivedAt: now, archivedBy: p.userId } : { archivedAt: null, archivedBy: null }).where(eq(s.article.id, id)).returning({ id: s.article.id });
  if (!done.length) return { ok: false, error: "notFound" };
  await audit(db, { actorId: p.userId, action: archived ? "article.archived" : "article.restored", entityType: "article", entityId: id });
  return { ok: true, id, change: await articleChange(db, id) };
}

/* ------------------------------------------------------------------ FAQs */

export async function listFaqsAdmin(db: Db) {
  const faqs = await db.select().from(s.faq).orderBy(asc(s.faq.sort));
  const tr = await db.select().from(s.faqTranslation);
  return faqs.map((f) => ({ ...f, ar: tr.find((x) => x.faqId === f.id && x.locale === "ar") ?? null, en: tr.find((x) => x.faqId === f.id && x.locale === "en") ?? null }));
}

export interface FaqInput { showOnHome: boolean; sort: number; ar: { question: string; answer: string; slug: string }; en: { question: string; answer: string; slug: string } }

export async function saveFaq(db: Db, p: Principal, id: string | null, input: FaqInput): Promise<Saved> {
  if (!can(p, id ? "faq.edit" : "faq.create")) return { ok: false, error: "notFound" };
  for (const l of ["ar", "en"] as const) {
    if (!clean(input[l].question, 300) || !clean(input[l].answer, 3000) || !SLUG.test(clean(input[l].slug, 120))) return { ok: false, error: "badSlugOrTitle" };
    const [dupe] = await db.select({ id: s.faqTranslation.faqId }).from(s.faqTranslation).where(and(eq(s.faqTranslation.locale, l), eq(s.faqTranslation.slug, clean(input[l].slug, 120)), id ? ne(s.faqTranslation.faqId, id) : undefined));
    if (dupe) return { ok: false, error: "slugTaken" };
  }
  let faqId = id;
  await db.transaction(async (tx) => {
    if (faqId) {
      const done = await tx.update(s.faq).set({ showOnHome: !!input.showOnHome, sort: input.sort || 0 }).where(eq(s.faq.id, faqId)).returning({ id: s.faq.id });
      if (!done.length) throw new Error("notFound");
    } else {
      const [general] = await tx.select({ id: s.faqCategory.id }).from(s.faqCategory).limit(1);
      const [row] = await tx.insert(s.faq).values({ categoryId: general?.id ?? null, showOnHome: !!input.showOnHome, sort: input.sort || 0, primaryPage: "hub" }).returning({ id: s.faq.id });
      faqId = row!.id;
    }
    for (const l of ["ar", "en"] as const) {
      const values = { question: clean(input[l].question, 300), shortAnswer: clean(input[l].answer, 3000), slug: clean(input[l].slug, 120), contentUpdatedAt: new Date() };
      const [existing] = await tx.select({ id: s.faqTranslation.id }).from(s.faqTranslation).where(and(eq(s.faqTranslation.faqId, faqId!), eq(s.faqTranslation.locale, l)));
      if (existing) await tx.update(s.faqTranslation).set(values).where(eq(s.faqTranslation.id, existing.id));
      else await tx.insert(s.faqTranslation).values({ ...values, faqId: faqId!, locale: l, status: "draft" });
    }
  }).catch((e) => { if ((e as Error).message !== "notFound") throw e; faqId = null; });
  if (!faqId) return { ok: false, error: "notFound" };
  await revision(db, p, "faq", faqId, input);
  await audit(db, { actorId: p.userId, action: id ? "faq.updated" : "faq.created", entityType: "faq", entityId: faqId });
  return { ok: true, id: faqId, change: { type: "faq", id: faqId, slugs: { ar: input.ar.slug, en: input.en.slug } } };
}

export async function setFaqPublished(db: Db, p: Principal, id: string, publish: boolean): Promise<Saved> {
  if (!can(p, "faq.publish")) return { ok: false, error: "notFound" };
  const tr = await db.update(s.faqTranslation).set({ status: publish ? "published" : "draft" }).where(eq(s.faqTranslation.faqId, id)).returning({ locale: s.faqTranslation.locale, slug: s.faqTranslation.slug });
  if (!tr.length) return { ok: false, error: "notFound" };
  await audit(db, { actorId: p.userId, action: publish ? "faq.published" : "faq.unpublished", entityType: "faq", entityId: id });
  return { ok: true, id, change: { type: "faq", id, slugs: Object.fromEntries(tr.map((x) => [x.locale, x.slug])) } };
}

export async function setFaqArchived(db: Db, p: Principal, id: string, archived: boolean, now = new Date()): Promise<Saved> {
  if (!can(p, "faq.delete")) return { ok: false, error: "notFound" };
  const done = await db.update(s.faq).set(archived ? { archivedAt: now, archivedBy: p.userId } : { archivedAt: null, archivedBy: null }).where(eq(s.faq.id, id)).returning({ id: s.faq.id });
  if (!done.length) return { ok: false, error: "notFound" };
  await audit(db, { actorId: p.userId, action: archived ? "faq.archived" : "faq.restored", entityType: "faq", entityId: id });
  return { ok: true, id, change: { type: "faq", id, slugs: {} } };
}

/* ------------------------------------------------------------------ site texts (UI strings) */

export async function listUiStrings(db: Db) {
  return db.select().from(s.uiString).orderBy(asc(s.uiString.key));
}

export async function saveUiString(db: Db, p: Principal, key: string, input: L): Promise<Saved> {
  if (!can(p, "ui_strings.edit")) return { ok: false, error: "notFound" };
  const ar = clean(input.ar, 2000), en = clean(input.en, 2000);
  if (!ar || !en) return { ok: false, error: "required" };
  const done = await db.update(s.uiString).set({ ar, en }).where(eq(s.uiString.key, key)).returning({ key: s.uiString.key });
  if (!done.length) return { ok: false, error: "notFound" };
  await revision(db, p, "ui_string", key, { ar, en });
  await audit(db, { actorId: p.userId, action: "ui_string.updated", entityType: "ui_string", entityId: key });
  return { ok: true, id: key, change: { type: "uiStrings" } };
}

/* ------------------------------------------------------------------ page texts */

export async function listPagesAdmin(db: Db) {
  const pages = await db.select().from(s.page).where(isNull(s.page.archivedAt)).orderBy(asc(s.page.key));
  const tr = await db.select().from(s.pageTranslation);
  return pages.map((pg) => ({ ...pg, ar: tr.find((x) => x.pageId === pg.id && x.locale === "ar") ?? null, en: tr.find((x) => x.pageId === pg.id && x.locale === "en") ?? null }));
}

export interface PageSide { title: string; metaTitle: string; metaDescription: string; body: string }

export async function savePageTexts(db: Db, p: Principal, key: string, input: { ar: PageSide; en: PageSide; noindex: boolean }): Promise<Saved> {
  if (!can(p, "page.edit")) return { ok: false, error: "notFound" };
  const page = (await listPagesAdmin(db)).find((x) => x.key === key);
  if (!page) return { ok: false, error: "notFound" };
  const changeNoindex = can(p, "page.publish");
  for (const l of ["ar", "en"] as const) {
    const tr = page[l];
    if (!tr || !clean(input[l].title, 200)) return { ok: false, error: "required" };
    const paragraphs = toParagraphs(input[l].body);
    const hadBody = !!(tr.body as { paragraphs?: string[] } | null)?.paragraphs;
    await db.update(s.pageTranslation).set({
      title: clean(input[l].title, 200), metaTitle: clean(input[l].metaTitle, 120) || null, metaDescription: clean(input[l].metaDescription, 300) || null,
      ...(hadBody || paragraphs.length ? { body: { paragraphs } } : {}), ...(changeNoindex ? { noindex: !!input.noindex } : {}), contentUpdatedAt: new Date(),
    }).where(eq(s.pageTranslation.id, tr.id));
  }
  await revision(db, p, "page", page.id, input);
  await audit(db, { actorId: p.userId, action: "page.updated", entityType: "page", entityId: page.id, diff: { key } });
  return { ok: true, id: page.id, change: { type: "section", pageKey: key } };
}

/* ------------------------------------------------------------------ media */

export async function listMediaAdmin(db: Db, opts: { private?: boolean } = {}) {
  const media = await db.select().from(s.media).where(eq(s.media.bucket, opts.private ? "private" : "public")).orderBy(desc(s.media.createdAt));
  const tr = await db.select().from(s.mediaTranslation);
  return media.map((m) => ({ ...m, alt: { ar: tr.find((x) => x.mediaId === m.id && x.locale === "ar")?.alt ?? "", en: tr.find((x) => x.mediaId === m.id && x.locale === "en")?.alt ?? "" } }));
}

export const MEDIA_MAX_BYTES = 15 * 1024 * 1024;
const MAGIC: [string, (b: Uint8Array) => boolean, string][] = [
  ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, ".jpg"],
  ["image/png", (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47, ".png"],
  ["image/webp", (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45, ".webp"],
];

/**
 * Upload (plan 10.2): type from magic bytes (not the file name), 15 MB cap, re-encoded with sharp
 * (metadata such as GPS stripped, orientation applied), content-hash keys. Objects are never deleted.
 */
export async function uploadMedia(db: Db, p: Principal, file: { bytes: Uint8Array; altAr: string; altEn: string; patientPhoto?: boolean; consentDate?: string }, store: { put: (bucket: string, key: string, body: Uint8Array, type: string) => Promise<void> }): Promise<Saved> {
  if (!can(p, "media.create")) return { ok: false, error: "notFound" };
  // Patient photos (Phase 6d) go to the private bucket, need the private-files permission and a
  // signed consent date, and are never served publicly.
  const isPrivate = !!file.patientPhoto;
  if (isPrivate && !can(p, "media.view_private")) return { ok: false, error: "notFound" };
  if (isPrivate && !/^\d{4}-\d{2}-\d{2}$/.test(file.consentDate ?? "")) return { ok: false, error: "consentRequired" };
  if (!file.bytes.length || file.bytes.length > MEDIA_MAX_BYTES) return { ok: false, error: "tooLarge" };
  const kind = MAGIC.find(([, test]) => test(file.bytes));
  if (!kind) return { ok: false, error: "badType" };
  const sharp = (await import("sharp")).default;
  let out: Buffer, meta: { width?: number; height?: number };
  try {
    const img = sharp(file.bytes, { limitInputPixels: 50_000_000 }).rotate();
    out = kind[0] === "image/png" ? await img.png().toBuffer() : kind[0] === "image/webp" ? await img.webp({ quality: 90 }).toBuffer() : await img.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
    meta = await sharp(out).metadata();
  } catch {
    return { ok: false, error: "badType" };
  }
  const checksum = createHash("sha256").update(out).digest("hex");
  const [existing] = await db.select({ id: s.media.id }).from(s.media).where(eq(s.media.checksum, checksum));
  if (existing) return { ok: true, id: existing.id, change: { type: "media" } };
  const r2Key = `${isPrivate ? "private" : "media"}/${checksum.slice(0, 16)}${kind[2]}`;
  await store.put(isPrivate ? "media-private" : "media-public", r2Key, new Uint8Array(out), kind[0]);
  let consentRecordId: string | null = null;
  if (isPrivate) {
    const [c] = await db.insert(s.consentRecord).values({ subjectLabel: clean(file.altEn || file.altAr, 120) || "patient photo", scope: "photo", signedOn: file.consentDate! }).returning({ id: s.consentRecord.id });
    consentRecordId = c!.id;
  }
  const [row] = await db.insert(s.media).values({ r2Key, bucket: isPrivate ? "private" : "public", mime: kind[0], bytes: out.length, width: meta.width ?? 0, height: meta.height ?? 0, checksum, uploadedBy: p.userId, isPatientPhoto: isPrivate, consentRecordId }).returning({ id: s.media.id });
  await db.insert(s.mediaTranslation).values([{ mediaId: row!.id, locale: "ar", alt: clean(file.altAr, 300) }, { mediaId: row!.id, locale: "en", alt: clean(file.altEn, 300) }]);
  await audit(db, { actorId: p.userId, action: "media.uploaded", entityType: "media", entityId: row!.id });
  return { ok: true, id: row!.id, change: { type: "media" } };
}

export async function saveMediaAlt(db: Db, p: Principal, id: string, alt: L): Promise<Saved> {
  if (!can(p, "media.edit")) return { ok: false, error: "notFound" };
  for (const l of ["ar", "en"] as const) {
    const done = await db.update(s.mediaTranslation).set({ alt: clean(alt[l], 300) }).where(and(eq(s.mediaTranslation.mediaId, id), eq(s.mediaTranslation.locale, l))).returning({ id: s.mediaTranslation.id });
    if (!done.length) await db.insert(s.mediaTranslation).values({ mediaId: id, locale: l, alt: clean(alt[l], 300) });
  }
  await audit(db, { actorId: p.userId, action: "media.alt", entityType: "media", entityId: id });
  return { ok: true, id, change: { type: "media" } };
}

export async function setMediaArchived(db: Db, p: Principal, id: string, archived: boolean, now = new Date()): Promise<Saved> {
  if (!can(p, "media.delete")) return { ok: false, error: "notFound" };
  const done = await db.update(s.media).set(archived ? { archivedAt: now, archivedBy: p.userId } : { archivedAt: null, archivedBy: null }).where(eq(s.media.id, id)).returning({ id: s.media.id });
  if (!done.length) return { ok: false, error: "notFound" };
  await audit(db, { actorId: p.userId, action: archived ? "media.archived" : "media.restored", entityType: "media", entityId: id });
  return { ok: true, id, change: { type: "media" } };
}

/** A private object, only for users with media.view_private (served by an admin route, never public). */
export async function privateMediaObject(db: Db, p: Principal, id: string) {
  if (!can(p, "media.view_private") || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [m] = await db.select().from(s.media).where(and(eq(s.media.id, id), eq(s.media.bucket, "private")));
  return m ?? null;
}
