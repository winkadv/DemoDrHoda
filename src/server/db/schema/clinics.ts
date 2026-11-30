import { date, index, integer, numeric, pgTable, smallint, text, time, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { archive, contentUpdatedAt, id, localeEnum, localized, publishStatusEnum, seoColumns, timestamps } from "./common";

/** All contact and location fields are editable in the admin (plan 9.2, decision C-12). */
export const clinic = pgTable("clinic", {
  id: id(),
  key: text("key").notNull().unique(),
  sort: integer("sort").notNull().default(0),
  phoneE164: text("phone_e164"),
  whatsappE164: text("whatsapp_e164"),
  lat: numeric("lat", { precision: 9, scale: 6 }),
  lng: numeric("lng", { precision: 9, scale: 6 }),
  mapUrl: text("map_url"),
  mapQuery: text("map_query").notNull(),
  gbpUrl: text("gbp_url"),
  timezone: text("timezone").notNull().default("Africa/Cairo"),
  status: publishStatusEnum("status").notNull().default("draft"),
  ...timestamps,
  ...archive,
});

export const clinicTranslation = pgTable(
  "clinic_translation",
  {
    id: id(),
    clinicId: uuid("clinic_id").notNull().references(() => clinic.id),
    locale: localeEnum("locale").notNull(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    shortName: text("short_name").notNull(),
    subLabel: text("sub_label"),
    description: text("description").notNull(),
    address: text("address"),
    daysLabel: text("days_label").notNull(),
    hoursLabel: text("hours_label").notNull(),
    ...seoColumns,
    contentUpdatedAt: contentUpdatedAt(),
    ...timestamps,
  },
  (t) => [uniqueIndex("clinic_tr_entity_locale").on(t.clinicId, t.locale), uniqueIndex("clinic_tr_locale_slug").on(t.locale, t.slug)],
);

/** Opening hours per weekday (0 = Sunday ... 6 = Saturday), used for booking days and JSON-LD. */
export const clinicHours = pgTable(
  "clinic_hours",
  {
    id: id(),
    clinicId: uuid("clinic_id").notNull().references(() => clinic.id),
    weekday: smallint("weekday").notNull(),
    opensAt: time("opens_at").notNull(),
    closesAt: time("closes_at").notNull(),
    ...timestamps,
    ...archive,
  },
  (t) => [index("clinic_hours_clinic_idx").on(t.clinicId, t.weekday)],
);

export const clinicClosure = pgTable(
  "clinic_closure",
  {
    id: id(),
    clinicId: uuid("clinic_id").notNull().references(() => clinic.id),
    date: date("date").notNull(),
    reason: localized("reason"),
    ...timestamps,
    ...archive,
  },
  (t) => [index("clinic_closure_idx").on(t.clinicId, t.date)],
);
