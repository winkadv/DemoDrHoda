import { boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, real, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { archive, id, localeEnum, timestamps } from "./common";

export const mediaBucketEnum = pgEnum("media_bucket", ["public", "private"]);

/** Stores R2 keys only, never hostnames (plan 8.6). Archiving hides; objects are never deleted. */
export const media = pgTable(
  "media",
  {
    id: id(),
    r2Key: text("r2_key").notNull().unique(),
    bucket: mediaBucketEnum("bucket").notNull().default("public"),
    mime: text("mime").notNull(),
    bytes: integer("bytes").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    blurDataUrl: text("blur_data_url"),
    focalX: real("focal_x"),
    focalY: real("focal_y"),
    isPatientPhoto: boolean("is_patient_photo").notNull().default(false),
    consentRecordId: uuid("consent_record_id"),
    checksum: text("checksum").notNull(),
    uploadedBy: text("uploaded_by"),
    ...timestamps,
    ...archive,
  },
  (t) => [uniqueIndex("media_checksum_unique").on(t.checksum)],
);

export const mediaTranslation = pgTable(
  "media_translation",
  {
    id: id(),
    mediaId: uuid("media_id").notNull().references(() => media.id),
    locale: localeEnum("locale").notNull(),
    alt: text("alt").notNull().default(""),
    caption: text("caption"),
    credit: text("credit"),
    ...timestamps,
  },
  (t) => [uniqueIndex("media_tr_entity_locale").on(t.mediaId, t.locale)],
);

export const mediaUsage = pgTable(
  "media_usage",
  {
    mediaId: uuid("media_id").notNull().references(() => media.id),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.mediaId, t.entityType, t.entityId] })],
);

/** Every save keeps a snapshot; nothing is pruned (plan 10.1). */
export const revision = pgTable(
  "revision",
  {
    id: id(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    locale: text("locale"),
    snapshot: jsonb("snapshot").notNull(),
    authorId: text("author_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("revision_entity_idx").on(t.entityType, t.entityId, t.createdAt.desc())],
);
