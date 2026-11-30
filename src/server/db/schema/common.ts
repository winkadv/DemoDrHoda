import { boolean, customType, jsonb, pgEnum, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { uuidv7 } from "../uuid";

export const localeEnum = pgEnum("locale", ["ar", "en"]);

export const publishStatusEnum = pgEnum("publish_status", ["draft", "in_review", "scheduled", "published", "archived"]);

/** A string in both languages (plan 7.1). */
export type Localized = { ar: string; en: string };
export const localized = (name: string) => jsonb(name).$type<Localized>();

export const id = () => uuid("id").primaryKey().$defaultFn(uuidv7);

export const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
};

/** Only meaningful edits bump this; it drives sitemap lastmod (plan 7.1). */
export const contentUpdatedAt = () => timestamp("content_updated_at", { withTimezone: true }).notNull().defaultNow();

/** "Delete" in the admin means archive (plan 10.1). Nothing is hard-deleted by the app. */
export const archive = {
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  archivedBy: text("archived_by"),
};

/** SEO fields carried by every translation table (plan 7.1). */
export const seoColumns = {
  metaTitle: text("meta_title"),
  metaDescription: text("meta_description"),
  ogImageId: uuid("og_image_id"),
  canonicalOverride: text("canonical_override"),
  noindex: boolean("noindex").notNull().default(false),
  summary: text("summary"),
};

export const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });
