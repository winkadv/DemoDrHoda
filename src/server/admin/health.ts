import { and, eq, isNull } from "drizzle-orm";
import * as s from "@/server/db/schema";
import type { Db } from "@/server/queries";

/**
 * SEO health (plan 9.2, Phase 6d): what to fix before and after launch, with a link to the screen
 * where it is fixed. Read-only. Lengths follow common search-result limits.
 */
export type Issue = { kind: "missingMeta" | "titleLength" | "descriptionLength" | "missingTranslation" | "duplicateTitle" | "missingAlt" | "samplePublished"; entity: string; locale?: "ar" | "en"; detail: string; href: string };

const TITLE_MAX = 60, DESC_MIN = 50, DESC_MAX = 160;

export async function seoHealth(db: Db): Promise<Issue[]> {
  const issues: Issue[] = [];
  const check = (entity: string, href: string, locale: "ar" | "en", title: string, metaTitle: string | null, metaDescription: string | null, noindex = false) => {
    if (noindex) return;
    if (!metaDescription) issues.push({ kind: "missingMeta", entity, locale, detail: title, href });
    else if (metaDescription.length < DESC_MIN || metaDescription.length > DESC_MAX) issues.push({ kind: "descriptionLength", entity, locale, detail: `${metaDescription.length}`, href });
    const shown = metaTitle ?? title;
    if (shown.length > TITLE_MAX) issues.push({ kind: "titleLength", entity, locale, detail: `${shown.length}`, href });
  };

  const pages = await db.select({ p: s.page, t: s.pageTranslation }).from(s.page).innerJoin(s.pageTranslation, eq(s.pageTranslation.pageId, s.page.id)).where(isNull(s.page.archivedAt));
  for (const { p, t } of pages) check(`page:${p.key}`, `/admin/pages/${p.key}`, t.locale, t.title, t.metaTitle, t.metaDescription, t.noindex);

  const techniques = await db.select({ t: s.techniqueTranslation, id: s.technique.id }).from(s.technique).innerJoin(s.techniqueTranslation, eq(s.techniqueTranslation.techniqueId, s.technique.id)).where(isNull(s.technique.archivedAt));
  for (const { t, id } of techniques) check(`technique:${t.name}`, `/admin/techniques/${id}`, t.locale, t.name, t.metaTitle, t.metaDescription ?? t.summary ?? t.description);

  const articles = await db.select({ a: s.article, t: s.articleTranslation }).from(s.article).leftJoin(s.articleTranslation, eq(s.articleTranslation.articleId, s.article.id)).where(isNull(s.article.archivedAt));
  const byArticle = new Map<string, typeof articles>();
  for (const r of articles) byArticle.set(r.a.id, [...(byArticle.get(r.a.id) ?? []), r]);
  for (const [id, rows] of byArticle) {
    const href = `/admin/articles/${id}`;
    const locales = rows.map((r) => r.t?.locale).filter(Boolean);
    for (const l of ["ar", "en"] as const) if (!locales.includes(l)) issues.push({ kind: "missingTranslation", entity: "article", locale: l, detail: rows[0]?.t?.title ?? id, href });
    for (const r of rows) if (r.t && r.t.status === "published") check(`article:${r.t.title}`, href, r.t.locale, r.t.title, r.t.metaTitle, r.t.metaDescription ?? r.t.excerpt, r.t.noindex);
    if (rows[0]!.a.isSample && rows.some((r) => r.t?.status === "published")) issues.push({ kind: "samplePublished", entity: "article", detail: rows[0]!.t?.title ?? id, href });
  }

  const samples = await db.select().from(s.testimonial).where(and(eq(s.testimonial.isSample, true), eq(s.testimonial.status, "published"), isNull(s.testimonial.archivedAt)));
  for (const t of samples) issues.push({ kind: "samplePublished", entity: "testimonial", detail: t.displayName.en, href: `/admin/testimonials/${t.id}` });

  // Duplicate visible titles within a language confuse search results.
  for (const l of ["ar", "en"] as const) {
    const titles = [...pages.filter((x) => x.t.locale === l && !x.t.noindex).map((x) => ({ title: x.t.metaTitle ?? x.t.title, href: `/admin/pages/${x.p.key}` })), ...articles.filter((x) => x.t?.locale === l && x.t.status === "published" && !x.t.noindex).map((x) => ({ title: x.t!.metaTitle ?? x.t!.title, href: `/admin/articles/${x.a.id}` }))];
    const seen = new Map<string, string>();
    for (const t of titles) {
      const k = t.title.trim().toLowerCase();
      if (seen.has(k)) issues.push({ kind: "duplicateTitle", entity: "title", locale: l, detail: t.title, href: t.href });
      else seen.set(k, t.href);
    }
  }

  // Decorative images have no description in either language on purpose; flag only a description
  // that exists in one language but is missing in the other.
  const media = await db.select({ m: s.media, t: s.mediaTranslation }).from(s.media).leftJoin(s.mediaTranslation, eq(s.mediaTranslation.mediaId, s.media.id)).where(and(isNull(s.media.archivedAt), eq(s.media.bucket, "public")));
  const alts = new Map<string, Partial<Record<"ar" | "en", string>>>();
  for (const { m, t } of media) if (t) alts.set(m.r2Key, { ...alts.get(m.r2Key), [t.locale]: t.alt.trim() });
  for (const [key, a] of alts) for (const l of ["ar", "en"] as const) if (!a[l] && a[l === "ar" ? "en" : "ar"]) issues.push({ kind: "missingAlt", entity: "media", locale: l, detail: key, href: "/admin/media" });
  return issues;
}
