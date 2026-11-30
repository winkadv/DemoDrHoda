import { and, asc, count, desc, eq, gte, isNull, ne, sql } from "drizzle-orm";
import * as s from "@/server/db/schema";
import type { Db } from "@/server/queries";
import { can, clinicsFor, type Principal } from "@/server/rbac/principal";
import { clinicFilter } from "./scope";
import { bookingConditions, type BookingFilters } from "./bookings";
import { auditEntries } from "./users";

/** Counts and queues follow the same view scope as the operational lists. No patient data is selected. */
export async function bookingWorkload(db: Db, p: Principal, filters: BookingFilters = {}) {
  if (!can(p, "booking.view")) return undefined;
  const where = bookingConditions(p, { ...filters, status: undefined });
  const rows = await db.select({ status: s.bookingRequest.status, n: count() }).from(s.bookingRequest).where(where).groupBy(s.bookingRequest.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<"new" | "contacted" | "confirmed" | "cancelled", number>>;
}

export async function overview(db: Db, p: Principal) {
  const workload = await bookingWorkload(db, p);
  const bookingScope = and(isNull(s.bookingRequest.archivedAt), clinicFilter(s.bookingRequest.clinicId, clinicsFor(p, "booking.view")));
  const today = sql`(now() AT TIME ZONE 'Africa/Cairo')::date`;
  const summary = workload ? (await db.select({
    today: sql<number>`count(*) filter (where ${s.bookingRequest.requestedDate} = ${today} and ${s.bookingRequest.status} <> 'cancelled')`.mapWith(Number),
    week: sql<number>`count(*) filter (where ${s.bookingRequest.createdAt} >= ((${today} - 6)::timestamp AT TIME ZONE 'Africa/Cairo') and ${s.bookingRequest.createdAt} < ((${today} + 1)::timestamp AT TIME ZONE 'Africa/Cairo'))`.mapWith(Number),
  }).from(s.bookingRequest).where(bookingScope))[0] : undefined;
  const daily = workload ? await db.select({
    day: sql<string>`to_char(${s.bookingRequest.createdAt} AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD')`, total: count(),
  }).from(s.bookingRequest).where(and(bookingScope,
    sql`${s.bookingRequest.createdAt} >= ((${today} - 6)::timestamp AT TIME ZONE 'Africa/Cairo')`,
    sql`${s.bookingRequest.createdAt} < ((${today} + 1)::timestamp AT TIME ZONE 'Africa/Cairo')`,
  )).groupBy(sql`to_char(${s.bookingRequest.createdAt} AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD')`) : [];
  const cairoDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const requestTrend = workload ? Array.from({ length: 7 }, (_, i) => {
    const date = new Date(`${cairoDate}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() - 6 + i);
    const day = date.toISOString().slice(0, 10);
    return { day, total: daily.find((row) => row.day === day)?.total ?? 0 };
  }) : undefined;
  const fields = { id: s.bookingRequest.id, ref: s.bookingRequest.ref, clinicId: s.bookingRequest.clinicId, status: s.bookingRequest.status, requestedDate: s.bookingRequest.requestedDate, createdAt: s.bookingRequest.createdAt, clinic: s.clinicTranslation.shortName };
  const upcoming = workload ? await db.select(fields).from(s.bookingRequest)
    .leftJoin(s.clinicTranslation, and(eq(s.clinicTranslation.clinicId, s.bookingRequest.clinicId), eq(s.clinicTranslation.locale, p.adminLocale)))
    .where(and(bookingScope, ne(s.bookingRequest.status, "cancelled"), gte(s.bookingRequest.requestedDate, today), sql`${s.bookingRequest.requestedDate} < ${today} + 7`))
    .orderBy(asc(s.bookingRequest.requestedDate), asc(s.bookingRequest.createdAt)).limit(6) : [];
  const recent = workload ? await db.select(fields).from(s.bookingRequest)
    .leftJoin(s.clinicTranslation, and(eq(s.clinicTranslation.clinicId, s.bookingRequest.clinicId), eq(s.clinicTranslation.locale, p.adminLocale)))
    .where(bookingScope).orderBy(desc(s.bookingRequest.createdAt)).limit(5) : [];
  const clinics = workload ? await db.select({ id: s.bookingRequest.clinicId, name: s.clinicTranslation.shortName, total: count(), pending: sql<number>`count(*) filter (where ${s.bookingRequest.status} in ('new', 'contacted'))`.mapWith(Number) })
    .from(s.bookingRequest).leftJoin(s.clinicTranslation, and(eq(s.clinicTranslation.clinicId, s.bookingRequest.clinicId), eq(s.clinicTranslation.locale, p.adminLocale)))
    .where(bookingScope).groupBy(s.bookingRequest.clinicId, s.clinicTranslation.shortName).orderBy(desc(count())) : [];
  const leads = can(p, "lead.view") ? await db.select({ status: s.phoneLead.status, n: count() }).from(s.phoneLead).where(isNull(s.phoneLead.archivedAt)).groupBy(s.phoneLead.status) : undefined;
  const activity = can(p, "audit.view") ? await auditEntries(db, 6) : undefined;
  return { newBookings: workload ? workload.new ?? 0 : undefined, newLeads: leads ? leads.find((r) => r.status === "new")?.n ?? 0 : undefined, workload, summary, requestTrend, upcoming, recent, clinics, activity };
}
