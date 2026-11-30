import { boolean, date, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { archive, id, localeEnum, localized, timestamps } from "./common";
import { clinic } from "./clinics";

/** Decision 7: a booking is a request; the clinic contacts the patient. */
export const bookingStatusEnum = pgEnum("booking_status", ["new", "contacted", "confirmed", "cancelled"]);
export const bookingSourceEnum = pgEnum("booking_source", ["overlay", "book_page", "quiz"]);

/**
 * Booking requests: date only (no time). Patient data is encrypted at the application level
 * (AES-256-GCM, keys outside the DB). Never deleted by the app (plan 10.1).
 */
export const bookingRequest = pgTable(
  "booking_request",
  {
    id: id(),
    ref: text("ref").notNull().unique(),
    clinicId: uuid("clinic_id").notNull().references(() => clinic.id),
    techniqueKey: text("technique_key").notNull(),
    requestedDate: date("requested_date").notNull(),
    locale: localeEnum("locale").notNull(),
    status: bookingStatusEnum("status").notNull().default("new"),
    nameEnc: text("name_enc").notNull(),
    phoneEnc: text("phone_enc").notNull(),
    ageEnc: text("age_enc").notNull(),
    conditionsEnc: text("conditions_enc").notNull(),
    phoneBidx: text("phone_bidx").notNull(),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
    consentVersion: text("consent_version").notNull(),
    source: bookingSourceEnum("source").notNull().default("overlay"),
    utm: jsonb("utm"),
    ipHash: text("ip_hash"),
    assignedTo: text("assigned_to"),
    ...timestamps,
    ...archive,
  },
  (t) => [
    index("booking_clinic_date_idx").on(t.clinicId, t.requestedDate),
    index("booking_status_created_idx").on(t.status, t.createdAt.desc()),
    index("booking_phone_bidx_idx").on(t.phoneBidx),
    index("booking_assignee_idx").on(t.assignedTo, t.status),
  ],
);

/** Full status history. Append-only (trigger + grants). */
export const bookingStatusEvent = pgTable(
  "booking_status_event",
  {
    id: id(),
    bookingId: uuid("booking_id").notNull().references(() => bookingRequest.id),
    fromStatus: bookingStatusEnum("from_status"),
    toStatus: bookingStatusEnum("to_status").notNull(),
    actorId: text("actor_id"),
    noteEnc: text("note_enc"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("booking_event_idx").on(t.bookingId, t.createdAt)],
);

/** Staff notes. Append-only (trigger + grants). */
export const bookingNote = pgTable(
  "booking_note",
  {
    id: id(),
    bookingId: uuid("booking_id").notNull().references(() => bookingRequest.id),
    authorId: text("author_id").notNull(),
    bodyEnc: text("body_enc").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("booking_note_idx").on(t.bookingId, t.createdAt)],
);

export const healthCondition = pgTable("health_condition", {
  id: id(),
  key: text("key").notNull().unique(),
  sort: integer("sort").notNull().default(0),
  isChronic: boolean("is_chronic").notNull().default(false),
  isPregnancy: boolean("is_pregnancy").notNull().default(false),
  isExclusive: boolean("is_exclusive").notNull().default(false),
  label: localized("label").notNull(),
  ...timestamps,
  ...archive,
});
