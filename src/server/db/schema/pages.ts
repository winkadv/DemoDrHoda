import { boolean, index, integer, jsonb, pgEnum, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { archive, contentUpdatedAt, id, localeEnum, publishStatusEnum, seoColumns, timestamps } from "./common";

export const page = pgTable("page", {
  id: id(),
  key: text("key").notNull().unique(),
  status: publishStatusEnum("status").notNull().default("draft"),
  ...timestamps,
  ...archive,
});

export const pageTranslation = pgTable(
  "page_translation",
  {
    id: id(),
    pageId: uuid("page_id").notNull().references(() => page.id),
    locale: localeEnum("locale").notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    body: jsonb("body"),
    ...seoColumns,
    contentUpdatedAt: contentUpdatedAt(),
    ...timestamps,
  },
  (t) => [uniqueIndex("page_tr_entity_locale").on(t.pageId, t.locale), uniqueIndex("page_tr_locale_slug").on(t.locale, t.slug)],
);

export const sectionTypeEnum = pgEnum("section_type", [
  "hero", "creds", "about", "philosophy", "difference", "shot", "index", "compare",
  "quiz", "process", "results", "clinics", "journal", "faq", "closing", "footer",
]);

/** Short structured copy per section, {ar,en} strings validated by a Zod schema per type. */
export const pageSection = pgTable(
  "page_section",
  {
    id: id(),
    pageId: uuid("page_id").notNull().references(() => page.id),
    type: sectionTypeEnum("type").notNull(),
    sort: integer("sort").notNull(),
    visible: boolean("visible").notNull().default(true),
    content: jsonb("content").notNull(),
    ...timestamps,
    ...archive,
  },
  (t) => [index("page_section_order").on(t.pageId, t.sort)],
);
