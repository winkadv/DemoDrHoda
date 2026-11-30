import { boolean, integer, jsonb, pgEnum, pgTable, smallint, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { archive, contentUpdatedAt, id, localeEnum, localized, seoColumns, timestamps } from "./common";

export const person = pgTable("person", {
  id: id(),
  key: text("key").notNull().unique(),
  imageId: uuid("image_id"),
  sameAs: text("same_as").array(),
  isPrimary: boolean("is_primary").notNull().default(false),
  ...timestamps,
  ...archive,
});

export const personTranslation = pgTable(
  "person_translation",
  {
    id: id(),
    personId: uuid("person_id").notNull().references(() => person.id),
    locale: localeEnum("locale").notNull(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    jobTitle: text("job_title"),
    shortBio: text("short_bio"),
    bio: text("bio"),
    signatureTitle: text("signature_title"),
    ...seoColumns,
    contentUpdatedAt: contentUpdatedAt(),
    ...timestamps,
  },
  (t) => [uniqueIndex("person_tr_entity_locale").on(t.personId, t.locale), uniqueIndex("person_tr_locale_slug").on(t.locale, t.slug)],
);

export const credentialTypeEnum = pgEnum("credential_type", ["degree", "license", "membership", "award", "publication", "media"]);

/** Empty until verified information is provided (deferred decision D-1). */
export const credential = pgTable("credential", {
  id: id(),
  personId: uuid("person_id").notNull().references(() => person.id),
  type: credentialTypeEnum("type").notNull(),
  title: localized("title").notNull(),
  issuer: localized("issuer"),
  year: smallint("year"),
  url: text("url"),
  sort: integer("sort").notNull().default(0),
  ...timestamps,
  ...archive,
});

/** Typed key/value settings (Zod-validated per key in src/lib/content/settings.ts). */
export const setting = pgTable("setting", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  ...timestamps,
});

/** Microcopy and validation messages, with {name} interpolation. */
export const uiString = pgTable("ui_string", {
  key: text("key").primaryKey(),
  ar: text("ar").notNull(),
  en: text("en").notNull(),
  description: text("description"),
  ...timestamps,
});

export const navLocationEnum = pgEnum("nav_location", ["header", "mobile", "footer_techniques", "footer_explore", "footer_legal"]);
export const navTargetEnum = pgEnum("nav_target", ["entity", "path", "anchor"]);

export const navItem = pgTable("nav_item", {
  id: id(),
  location: navLocationEnum("location").notNull(),
  sort: integer("sort").notNull().default(0),
  label: localized("label").notNull(),
  targetType: navTargetEnum("target_type").notNull(),
  targetRef: text("target_ref").notNull(),
  ...timestamps,
  ...archive,
});

export const redirect = pgTable("redirect", {
  id: id(),
  fromPath: text("from_path").notNull().unique(),
  toPath: text("to_path").notNull(),
  status: smallint("status").notNull().default(301),
  hits: integer("hits").notNull().default(0),
  createdBy: text("created_by"),
  ...timestamps,
  ...archive,
});
