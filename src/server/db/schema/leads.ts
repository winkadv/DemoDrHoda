import { index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { archive, id, localeEnum, timestamps } from "./common";

/**
 * "Leave your number" (plan v0.6, decision 3): a visitor leaves only a phone number; staff decide
 * to call or WhatsApp. The number is encrypted like booking phones. Never deleted by the app.
 */
export const leadStatusEnum = pgEnum("lead_status", ["new", "contacted"]);

export const phoneLead = pgTable(
  "phone_lead",
  {
    id: id(),
    phoneEnc: text("phone_enc").notNull(),
    phoneBidx: text("phone_bidx").notNull(),
    locale: localeEnum("locale").notNull(),
    status: leadStatusEnum("status").notNull().default("new"),
    source: text("source").notNull().default("footer"),
    pagePath: text("page_path"),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
    consentVersion: text("consent_version").notNull(),
    ipHash: text("ip_hash"),
    assignedTo: text("assigned_to"),
    ...timestamps,
    ...archive,
  },
  (t) => [index("phone_lead_status_created_idx").on(t.status, t.createdAt.desc()), index("phone_lead_bidx_idx").on(t.phoneBidx)],
);

/** Status history. Append-only (trigger + grants), like booking_status_event. */
export const phoneLeadStatusEvent = pgTable(
  "phone_lead_status_event",
  {
    id: id(),
    leadId: uuid("lead_id").notNull().references(() => phoneLead.id),
    fromStatus: leadStatusEnum("from_status"),
    toStatus: leadStatusEnum("to_status").notNull(),
    actorId: text("actor_id"),
    noteEnc: text("note_enc"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("phone_lead_event_idx").on(t.leadId, t.createdAt)],
);

/** Staff notes on a lead (Phase 6b). Append-only (trigger + grants), like booking_note. */
export const phoneLeadNote = pgTable(
  "phone_lead_note",
  {
    id: id(),
    leadId: uuid("lead_id").notNull().references(() => phoneLead.id),
    authorId: text("author_id").notNull(),
    bodyEnc: text("body_enc").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("phone_lead_note_idx").on(t.leadId, t.createdAt)],
);
