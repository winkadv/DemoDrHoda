import { boolean, check, integer, pgEnum, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { archive, contentUpdatedAt, id, localeEnum, localized, publishStatusEnum, seoColumns, timestamps } from "./common";

export const chronicSuitabilityEnum = pgEnum("chronic_suitability", ["after_assessment", "suitable"]);
export const techniqueRelationKindEnum = pgEnum("technique_relation_kind", ["builds_on", "sibling"]);

/** The five Elite techniques (plan 3.3). Brand names stay Latin in both languages. */
export const technique = pgTable(
  "technique",
  {
    id: id(),
    key: text("key").notNull().unique(),
    brandName: text("brand_name").notNull(),
    isCore: boolean("is_core").notNull().default(false),
    intensity: smallint("intensity").notNull(),
    bodyContouring: boolean("body_contouring").notNull().default(false),
    chronicConditions: chronicSuitabilityEnum("chronic_conditions").notNull().default("after_assessment"),
    sort: integer("sort").notNull().default(0),
    heroMediaId: uuid("hero_media_id"),
    serviceType: text("service_type"),
    status: publishStatusEnum("status").notNull().default("draft"),
    ...timestamps,
    ...archive,
  },
  (t) => [check("technique_intensity_range", sql`${t.intensity} between 1 and 3`)],
);

export const techniqueTranslation = pgTable(
  "technique_translation",
  {
    id: id(),
    techniqueId: uuid("technique_id").notNull().references(() => technique.id),
    locale: localeEnum("locale").notNull(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    tag: text("tag").notNull(),
    bookingSubtitle: text("booking_subtitle").notNull(),
    label: text("label"),
    lead: text("lead"),
    description: text("description").notNull(),
    bullets: text("bullets").array().notNull().default(sql`'{}'::text[]`),
    bestSuitedFor: text("best_suited_for").notNull(),
    goal: text("goal").notNull(),
    body: text("body"),
    audienceText: text("audience_text"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: text("reviewed_by"),
    ...seoColumns,
    contentUpdatedAt: contentUpdatedAt(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("technique_tr_entity_locale").on(t.techniqueId, t.locale),
    uniqueIndex("technique_tr_locale_slug").on(t.locale, t.slug),
    // Reserved for /techniques/compare and /techniques/which-elite-suits-me (plan 3.3).
    check("technique_slug_not_reserved", sql`${t.slug} not in ('compare', 'which-elite-suits-me')`),
  ],
);

export const techniqueHighlight = pgTable("technique_highlight", {
  id: id(),
  techniqueId: uuid("technique_id").notNull().references(() => technique.id),
  sort: integer("sort").notNull().default(0),
  title: localized("title").notNull(),
  text: localized("text").notNull(),
  ...timestamps,
  ...archive,
});

export const techniqueRelation = pgTable(
  "technique_relation",
  {
    techniqueId: uuid("technique_id").notNull().references(() => technique.id),
    relatedId: uuid("related_id").notNull().references(() => technique.id),
    kind: techniqueRelationKindEnum("kind").notNull(),
  },
  (t) => [primaryKey({ columns: [t.techniqueId, t.relatedId, t.kind] })],
);

/** Drives audience.healthCondition in JSON-LD (Elite Less, plan 4.2). */
export const techniqueCondition = pgTable(
  "technique_condition",
  {
    techniqueId: uuid("technique_id").notNull().references(() => technique.id),
    conditionKey: text("condition_key").notNull(),
  },
  (t) => [primaryKey({ columns: [t.techniqueId, t.conditionKey] })],
);
