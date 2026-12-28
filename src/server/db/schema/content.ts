import { boolean, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { archive, contentUpdatedAt, id, localeEnum, localized, publishStatusEnum, seoColumns, timestamps, tsvector } from "./common";
import { person } from "./site";
import { technique } from "./techniques";
import { clinic } from "./clinics";

export const articleCategory = pgTable("article_category", {
  id: id(),
  key: text("key").notNull().unique(),
  sort: integer("sort").notNull().default(0),
  ...timestamps,
  ...archive,
});

export const articleCategoryTranslation = pgTable(
  "article_category_translation",
  {
    id: id(),
    categoryId: uuid("category_id").notNull().references(() => articleCategory.id),
    locale: localeEnum("locale").notNull(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    ...seoColumns,
    ...timestamps,
  },
  (t) => [uniqueIndex("article_cat_tr_entity_locale").on(t.categoryId, t.locale), uniqueIndex("article_cat_tr_locale_slug").on(t.locale, t.slug)],
);

export const article = pgTable(
  "article",
  {
    id: id(),
    authorId: uuid("author_id").notNull().references(() => person.id),
    reviewerId: uuid("reviewer_id").references(() => person.id),
    categoryId: uuid("category_id").notNull().references(() => articleCategory.id),
    coverMediaId: uuid("cover_media_id"),
    featured: boolean("featured").notNull().default(false),
    isSample: boolean("is_sample").notNull().default(false),
    ...timestamps,
    ...archive,
  },
  (t) => [index("article_category_idx").on(t.categoryId)],
);

export const articleTranslation = pgTable(
  "article_translation",
  {
    id: id(),
    articleId: uuid("article_id").notNull().references(() => article.id),
    locale: localeEnum("locale").notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    excerpt: text("excerpt"),
    keyTakeaways: text("key_takeaways").array().notNull().default(sql`'{}'::text[]`),
    body: jsonb("body"),
    bodyText: text("body_text").notNull().default(""),
    readingMinutes: integer("reading_minutes").notNull().default(1),
    status: publishStatusEnum("status").notNull().default("draft"),
    publishAt: timestamp("publish_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    // Arabic is normalized (أ/إ/آ → ا, ة → ه, ى → ي) before indexing (plan 7.4).
    search: tsvector("search").generatedAlwaysAs(
      sql`case when locale = 'ar'
        then to_tsvector('arabic'::regconfig, translate(coalesce(title, '') || ' ' || coalesce(body_text, ''), 'أإآةى', 'اااهي'))
        else to_tsvector('english'::regconfig, coalesce(title, '') || ' ' || coalesce(body_text, '')) end`,
    ),
    ...seoColumns,
    contentUpdatedAt: contentUpdatedAt(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("article_tr_entity_locale").on(t.articleId, t.locale),
    uniqueIndex("article_tr_locale_slug").on(t.locale, t.slug),
    index("article_tr_published_idx").on(t.locale, t.publishedAt.desc()).where(sql`${t.status} = 'published'`),
    index("article_tr_search_idx").using("gin", t.search),
    index("article_tr_title_trgm").using("gin", sql`${t.title} gin_trgm_ops`),
  ],
);

export const articleTechnique = pgTable(
  "article_technique",
  {
    articleId: uuid("article_id").notNull().references(() => article.id),
    techniqueId: uuid("technique_id").notNull().references(() => technique.id),
  },
  (t) => [primaryKey({ columns: [t.articleId, t.techniqueId] })],
);

export const articleSource = pgTable("article_source", {
  id: id(),
  articleId: uuid("article_id").notNull().references(() => article.id),
  sort: integer("sort").notNull().default(0),
  title: text("title").notNull(),
  publisher: text("publisher"),
  url: text("url").notNull(),
  accessedOn: date("accessed_on"),
  ...timestamps,
  ...archive,
});

export const faqCategory = pgTable("faq_category", {
  id: id(),
  key: text("key").notNull().unique(),
  sort: integer("sort").notNull().default(0),
  name: localized("name").notNull(),
  ...timestamps,
  ...archive,
});

export const faqPrimaryPageEnum = pgEnum("faq_primary_page", ["hub", "technique", "clinic", "own"]);

export const faq = pgTable(
  "faq",
  {
    id: id(),
    categoryId: uuid("category_id").references(() => faqCategory.id),
    techniqueId: uuid("technique_id").references(() => technique.id),
    clinicId: uuid("clinic_id").references(() => clinic.id),
    sort: integer("sort").notNull().default(0),
    showOnHome: boolean("show_on_home").notNull().default(false),
    hasPage: boolean("has_page").notNull().default(false),
    primaryPage: faqPrimaryPageEnum("primary_page").notNull().default("hub"),
    ...timestamps,
    ...archive,
  },
  (t) => [index("faq_category_idx").on(t.categoryId, t.sort), index("faq_technique_idx").on(t.techniqueId), index("faq_clinic_idx").on(t.clinicId)],
);

export const faqTranslation = pgTable(
  "faq_translation",
  {
    id: id(),
    faqId: uuid("faq_id").notNull().references(() => faq.id),
    locale: localeEnum("locale").notNull(),
    slug: text("slug").notNull(),
    question: text("question").notNull(),
    shortAnswer: text("short_answer").notNull(),
    longAnswer: jsonb("long_answer"),
    status: publishStatusEnum("status").notNull().default("draft"),
    ...seoColumns,
    contentUpdatedAt: contentUpdatedAt(),
    ...timestamps,
  },
  (t) => [uniqueIndex("faq_tr_entity_locale").on(t.faqId, t.locale), uniqueIndex("faq_tr_locale_slug").on(t.locale, t.slug)],
);

export const consentScopeEnum = pgEnum("consent_scope", ["photo", "video", "testimonial"]);

export const consentRecord = pgTable("consent_record", {
  id: id(),
  subjectLabel: text("subject_label").notNull(),
  scope: consentScopeEnum("scope").notNull(),
  signedOn: date("signed_on").notNull(),
  expiresOn: date("expires_on"),
  documentMediaId: uuid("document_media_id"),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  ...timestamps,
  ...archive,
});

export const testimonial = pgTable("testimonial", {
  id: id(),
  techniqueId: uuid("technique_id").references(() => technique.id),
  clinicId: uuid("clinic_id").references(() => clinic.id),
  consentRecordId: uuid("consent_record_id").references(() => consentRecord.id),
  sort: integer("sort").notNull().default(0),
  showOnHome: boolean("show_on_home").notNull().default(false),
  status: publishStatusEnum("status").notNull().default("draft"),
  isSample: boolean("is_sample").notNull().default(false),
  quote: localized("quote").notNull(),
  displayName: localized("display_name").notNull(),
  /** This patient's own before/after pair: both or neither (needs a photo consent record). */
  beforeMediaId: uuid("before_media_id"),
  afterMediaId: uuid("after_media_id"),
  photoConsentRecordId: uuid("photo_consent_record_id").references(() => consentRecord.id),
  ...timestamps,
  ...archive,
});

/** A before/after result. Today one finished image (`posterMediaId`) with no patient details. */
export const resultCase = pgTable("result_case", {
  id: id(),
  techniqueId: uuid("technique_id").references(() => technique.id),
  posterMediaId: uuid("poster_media_id"),
  beforeMediaId: uuid("before_media_id"),
  afterMediaId: uuid("after_media_id"),
  consentRecordId: uuid("consent_record_id").references(() => consentRecord.id),
  sort: integer("sort").notNull().default(0),
  status: publishStatusEnum("status").notNull().default("draft"),
  isSample: boolean("is_sample").notNull().default(false),
  caption: localized("caption"),
  ...timestamps,
  ...archive,
});

export const videoProviderEnum = pgEnum("video_provider", ["youtube", "upload"]);

export const video = pgTable("video", {
  id: id(),
  provider: videoProviderEnum("provider").notNull(),
  urlOrMediaId: text("url_or_media_id").notNull(),
  durationSeconds: integer("duration_seconds"),
  thumbnailMediaId: uuid("thumbnail_media_id"),
  uploadDate: date("upload_date"),
  techniqueId: uuid("technique_id").references(() => technique.id),
  consentRecordId: uuid("consent_record_id").references(() => consentRecord.id),
  title: localized("title").notNull(),
  description: localized("description"),
  transcript: localized("transcript"),
  status: publishStatusEnum("status").notNull().default("draft"),
  ...timestamps,
  ...archive,
});

export const processStep = pgTable("process_step", {
  id: id(),
  sort: integer("sort").notNull(),
  mediaId: uuid("media_id"),
  objectPosition: text("object_position"),
  numberLabel: localized("number_label").notNull(),
  title: localized("title").notNull(),
  body: localized("body").notNull(),
  bullets: jsonb("bullets").$type<{ ar: string; en: string }[]>().notNull(),
  ...timestamps,
  ...archive,
});
