import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, lte, type SQL } from "drizzle-orm";
import * as s from "@/server/db/schema";
import { loadSettings, type Db } from "@/server/queries";
import { can, clinicsFor, type Principal } from "@/server/rbac/principal";
import { decrypt, encrypt, type KeyRing } from "@/server/crypto";
import { audit } from "@/server/auth/accounts";
import { fillTemplate, readTemplates, staffWhatsAppUrl } from "@/lib/whatsapp";
import { clinicFilter } from "./scope";

/**
 * Booking requests in the admin (plan 9.2, Phase 6b). Every function takes the principal and
 * filters by it: rows outside the user's clinics do not exist for them (the page answers 404), and
 * patient data is decrypted only with booking.view_pii for that clinic. Nothing is deleted.
 */
export type Keys = { ring: KeyRing };
export const BOOKING_STATUSES = ["new", "contacted", "confirmed", "cancelled"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const PAGE = 25;

export interface BookingFilters { q?: string; status?: string; clinicId?: string; from?: string; to?: string; page?: number; archived?: boolean; mine?: boolean }

const safeDecrypt = (v: string | null | undefined, keys: Keys) => {
  if (!v) return "";
  try { return decrypt(v, keys.ring); } catch { return ""; }
};

/** Shared list/count predicate so status totals always match the selected filters. */
export function bookingConditions(p: Principal, f: BookingFilters) {
  const scope = clinicsFor(p, "booking.view");
  const where: (SQL | undefined)[] = [clinicFilter(s.bookingRequest.clinicId, scope), f.archived ? undefined : isNull(s.bookingRequest.archivedAt)];
  if (f.status && (BOOKING_STATUSES as readonly string[]).includes(f.status)) where.push(eq(s.bookingRequest.status, f.status as BookingStatus));
  if (f.status === "follow-up") where.push(inArray(s.bookingRequest.status, ["new", "contacted"]));
  // Malformed filter values are ignored (a bad value must not become a database error).
  if (f.clinicId && /^[0-9a-f-]{36}$/i.test(f.clinicId)) where.push(eq(s.bookingRequest.clinicId, f.clinicId));
  if (f.q?.trim()) where.push(ilike(s.bookingRequest.ref, `%${f.q.trim().slice(0, 80).replace(/[\\%_]/g, "\\$&")}%`));
  if (f.mine) where.push(eq(s.bookingRequest.assignedTo, p.userId));
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) where.push(gte(s.bookingRequest.requestedDate, f.from));
  if (f.to && /^\d{4}-\d{2}-\d{2}$/.test(f.to)) where.push(lte(s.bookingRequest.requestedDate, f.to));
  return and(...where);
}

export async function listBookings(db: Db, p: Principal, f: BookingFilters, keys: Keys) {
  const cond = bookingConditions(p, f);
  const page = Math.max(1, f.page ?? 1);
  const [total] = await db.select({ n: count() }).from(s.bookingRequest).where(cond);
  const rows = await db.select().from(s.bookingRequest).where(cond).orderBy(desc(s.bookingRequest.createdAt)).limit(PAGE).offset((page - 1) * PAGE);
  return {
    total: total?.n ?? 0,
    page,
    rows: rows.map((r) => {
      const pii = can(p, "booking.view_pii", r.clinicId);
      return { id: r.id, ref: r.ref, clinicId: r.clinicId, techniqueKey: r.techniqueKey, requestedDate: r.requestedDate, status: r.status, source: r.source, locale: r.locale, createdAt: r.createdAt, archivedAt: r.archivedAt, name: pii ? safeDecrypt(r.nameEnc, keys) : null, phone: pii ? safeDecrypt(r.phoneEnc, keys) : null };
    }),
  };
}

/** One request, or null when it does not exist or is outside the user's clinics. */
export async function getBooking(db: Db, p: Principal, id: string, keys: Keys) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [r] = await db.select().from(s.bookingRequest).where(eq(s.bookingRequest.id, id));
  if (!r || !can(p, "booking.view", r.clinicId)) return null;
  const pii = can(p, "booking.view_pii", r.clinicId);
  const events = await db.select({ e: s.bookingStatusEvent, actor: s.user.name }).from(s.bookingStatusEvent).leftJoin(s.user, eq(s.user.id, s.bookingStatusEvent.actorId)).where(eq(s.bookingStatusEvent.bookingId, id)).orderBy(asc(s.bookingStatusEvent.createdAt));
  const notes = await db.select({ n: s.bookingNote, author: s.user.name }).from(s.bookingNote).leftJoin(s.user, eq(s.user.id, s.bookingNote.authorId)).where(eq(s.bookingNote.bookingId, id)).orderBy(asc(s.bookingNote.createdAt));
  return {
    ...r,
    pii,
    name: pii ? safeDecrypt(r.nameEnc, keys) : null,
    phone: pii ? safeDecrypt(r.phoneEnc, keys) : null,
    age: pii ? safeDecrypt(r.ageEnc, keys) : null,
    conditions: pii ? (JSON.parse(safeDecrypt(r.conditionsEnc, keys) || "[]") as string[]) : null,
    events: events.map(({ e, actor }) => ({ id: e.id, from: e.fromStatus, to: e.toStatus, at: e.createdAt, actor, note: e.noteEnc && pii ? safeDecrypt(e.noteEnc, keys) : null })),
    notes: notes.map(({ n, author }) => ({ id: n.id, at: n.createdAt, author, body: safeDecrypt(n.bodyEnc, keys) })),
  };
}

export type Result = { ok: true } | { ok: false; error: string };

/** CSV cell, quoted; cells starting like a formula get a leading apostrophe (spreadsheet injection). */
export const csvCell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;

/** Status change with an append-only history entry (plan 7.3). Cancelled can be reached from any status. */
export async function setBookingStatus(db: Db, p: Principal, id: string, to: string, note: string, keys: Keys): Promise<Result> {
  const [r] = await db.select().from(s.bookingRequest).where(eq(s.bookingRequest.id, id));
  if (!r || !can(p, "booking.edit", r.clinicId)) return { ok: false, error: "notFound" };
  if (!(BOOKING_STATUSES as readonly string[]).includes(to)) return { ok: false, error: "badStatus" };
  if (r.status === to) return { ok: false, error: "sameStatus" };
  const clean = note.trim().slice(0, 2000);
  await db.transaction(async (tx) => {
    await tx.update(s.bookingRequest).set({ status: to as BookingStatus }).where(eq(s.bookingRequest.id, id));
    await tx.insert(s.bookingStatusEvent).values({ bookingId: id, fromStatus: r.status, toStatus: to as BookingStatus, actorId: p.userId, noteEnc: clean ? encrypt(clean, keys.ring) : null });
  });
  await audit(db, { actorId: p.userId, action: "booking.status", entityType: "booking_request", entityId: id, diff: { from: r.status, to } });
  return { ok: true };
}

export async function addBookingNote(db: Db, p: Principal, id: string, body: string, keys: Keys): Promise<Result> {
  const [r] = await db.select().from(s.bookingRequest).where(eq(s.bookingRequest.id, id));
  if (!r || !can(p, "booking.add_note", r.clinicId)) return { ok: false, error: "notFound" };
  const clean = body.trim().slice(0, 4000);
  if (!clean) return { ok: false, error: "emptyNote" };
  await db.insert(s.bookingNote).values({ bookingId: id, authorId: p.userId, bodyEnc: encrypt(clean, keys.ring) });
  await audit(db, { actorId: p.userId, action: "booking.note", entityType: "booking_request", entityId: id });
  return { ok: true };
}

/** "Delete" = archive (plan 10.1); restore is possible. */
export async function setBookingArchived(db: Db, p: Principal, id: string, archived: boolean, now = new Date()): Promise<Result> {
  const [r] = await db.select().from(s.bookingRequest).where(eq(s.bookingRequest.id, id));
  if (!r || !can(p, "booking.delete", r.clinicId)) return { ok: false, error: "notFound" };
  await db.update(s.bookingRequest).set(archived ? { archivedAt: now, archivedBy: p.userId } : { archivedAt: null, archivedBy: null }).where(eq(s.bookingRequest.id, id));
  await audit(db, { actorId: p.userId, action: archived ? "booking.archived" : "booking.restored", entityType: "booking_request", entityId: id });
  return { ok: true };
}

/** Staff WhatsApp button: needs booking.whatsapp and booking.view_pii (the patient's number). */
export async function bookingWhatsApp(db: Db, p: Principal, b: NonNullable<Awaited<ReturnType<typeof getBooking>>>, names: { clinic: string; technique: string }) {
  if (!b.phone || !can(p, "booking.whatsapp", b.clinicId) || !can(p, "booking.view_pii", b.clinicId)) return null;
  const templates = readTemplates((await loadSettings(db))["whatsapp.templates"]);
  const date = new Intl.DateTimeFormat(b.locale === "ar" ? "ar-EG" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${b.requestedDate}T00:00:00Z`));
  const text = fillTemplate(templates.booking[b.locale], { name: b.name ?? "", ref: b.ref, date, clinic: names.clinic, technique: names.technique });
  return staffWhatsAppUrl(b.phone, text);
}

/** CSV export (booking.export, audited). Rows follow the same clinic scope; PII only with view_pii. */
export async function bookingsCsv(db: Db, p: Principal, keys: Keys) {
  const scope = clinicsFor(p, "booking.export");
  const rows = await db.select().from(s.bookingRequest).where(and(clinicFilter(s.bookingRequest.clinicId, scope), isNull(s.bookingRequest.archivedAt))).orderBy(desc(s.bookingRequest.createdAt));
  const esc = csvCell;
  const lines = [["ref", "created_at", "clinic_id", "technique", "requested_date", "status", "source", "locale", "name", "phone"].join(",")];
  for (const r of rows) {
    const pii = can(p, "booking.view_pii", r.clinicId);
    lines.push([r.ref, r.createdAt.toISOString(), r.clinicId, r.techniqueKey, r.requestedDate, r.status, r.source, r.locale, pii ? safeDecrypt(r.nameEnc, keys) : "", pii ? safeDecrypt(r.phoneEnc, keys) : ""].map((x) => esc(String(x))).join(","));
  }
  await audit(db, { actorId: p.userId, action: "booking.exported", entityType: "booking_request", diff: { rows: rows.length } });
  return lines.join("\r\n") + "\r\n";
}
