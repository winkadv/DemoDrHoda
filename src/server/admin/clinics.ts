import { and, asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import * as s from "@/server/db/schema";
import type { Db } from "@/server/queries";
import { can, clinicsFor, type Principal } from "@/server/rbac/principal";
import { contactNumberInput } from "@/lib/content/settings";
import { audit } from "@/server/auth/accounts";
import { clinicFilter } from "./scope";

/**
 * Clinics in the admin (plan 9.2, decision C-12): contacts, map and Google Business Profile links,
 * names and addresses, days and hours, closures. Clinic-scoped permissions throughout.
 */
export type Result = { ok: true; key: string; slugs: { ar: string; en: string } } | { ok: false; error: string };

export async function listClinicsAdmin(db: Db, p: Principal, locale: "ar" | "en") {
  return db.select({ id: s.clinic.id, key: s.clinic.key, status: s.clinic.status, name: s.clinicTranslation.shortName, phone: s.clinic.phoneE164, whatsapp: s.clinic.whatsappE164 })
    .from(s.clinic).innerJoin(s.clinicTranslation, and(eq(s.clinicTranslation.clinicId, s.clinic.id), eq(s.clinicTranslation.locale, locale)))
    .where(and(isNull(s.clinic.archivedAt), clinicFilter(s.clinic.id, clinicsFor(p, "clinic.view")))).orderBy(asc(s.clinic.sort));
}

export async function getClinicAdmin(db: Db, p: Principal, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !can(p, "clinic.view", id)) return null;
  const [c] = await db.select().from(s.clinic).where(and(eq(s.clinic.id, id), isNull(s.clinic.archivedAt)));
  if (!c) return null;
  const tr = await db.select().from(s.clinicTranslation).where(eq(s.clinicTranslation.clinicId, id));
  const hours = await db.select().from(s.clinicHours).where(and(eq(s.clinicHours.clinicId, id), isNull(s.clinicHours.archivedAt))).orderBy(asc(s.clinicHours.weekday));
  const closures = await db.select().from(s.clinicClosure).where(and(eq(s.clinicClosure.clinicId, id), isNull(s.clinicClosure.archivedAt))).orderBy(asc(s.clinicClosure.date));
  return { ...c, ar: tr.find((t) => t.locale === "ar")!, en: tr.find((t) => t.locale === "en")!, hours, closures };
}

const slugsOf = async (db: Db, id: string) => {
  const tr = await db.select({ locale: s.clinicTranslation.locale, slug: s.clinicTranslation.slug }).from(s.clinicTranslation).where(eq(s.clinicTranslation.clinicId, id));
  return { ar: tr.find((t) => t.locale === "ar")?.slug ?? "", en: tr.find((t) => t.locale === "en")?.slug ?? "" };
};

const optionalHttps = z.string().trim().max(500).transform((v, ctx) => {
  if (!v) return null;
  if (!/^https:\/\/[^\s]+$/.test(v)) { ctx.addIssue({ code: "custom", message: "httpsUrl" }); return z.NEVER; }
  return v;
});
/** A latitude/longitude field: empty, or a number in range (its own error, so the message names the field). */
const coord = (min: number, max: number, error: "badLatitude" | "badLongitude") => z.string().trim().transform((v, ctx) => {
  if (!v) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) { ctx.addIssue({ code: "custom", message: error }); return z.NEVER; }
  return n.toFixed(6);
});
export const contactsSchema = z.object({ phone: contactNumberInput, whatsapp: contactNumberInput, mapUrl: optionalHttps, gbpUrl: optionalHttps, lat: coord(-90, 90, "badLatitude"), lng: coord(-180, 180, "badLongitude") });

export async function saveClinicContacts(db: Db, p: Principal, id: string, input: Record<string, string>): Promise<Result> {
  if (!can(p, "clinic.edit_contacts", id)) return { ok: false, error: "notFound" };
  const parsed = contactsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const v = parsed.data;
  const [c] = await db.update(s.clinic).set({ phoneE164: v.phone, whatsappE164: v.whatsapp, mapUrl: v.mapUrl, gbpUrl: v.gbpUrl, lat: v.lat, lng: v.lng }).where(eq(s.clinic.id, id)).returning({ key: s.clinic.key });
  if (!c) return { ok: false, error: "notFound" };
  await audit(db, { actorId: p.userId, action: "clinic.contacts", entityType: "clinic", entityId: id });
  return { ok: true, key: c.key, slugs: await slugsOf(db, id) };
}

const text = (max: number, required = true) => z.string().trim().max(max).refine((v) => !required || v.length > 0, "required");
const detailsSchema = z.object({ name: text(120), shortName: text(60), subLabel: text(120, false), description: text(1000), address: text(300, false), daysLabel: text(120), hoursLabel: text(120) });

export async function saveClinicDetails(db: Db, p: Principal, id: string, input: { ar: Record<string, string>; en: Record<string, string> }): Promise<Result> {
  if (!can(p, "clinic.edit", id)) return { ok: false, error: "notFound" };
  const ar = detailsSchema.safeParse(input.ar), en = detailsSchema.safeParse(input.en);
  if (!ar.success || !en.success) return { ok: false, error: "required" };
  for (const [locale, v] of [["ar", ar.data], ["en", en.data]] as const) {
    await db.update(s.clinicTranslation).set({ ...v, subLabel: v.subLabel || null, address: v.address || null, contentUpdatedAt: new Date() }).where(and(eq(s.clinicTranslation.clinicId, id), eq(s.clinicTranslation.locale, locale)));
  }
  const [c] = await db.select({ key: s.clinic.key }).from(s.clinic).where(eq(s.clinic.id, id));
  await audit(db, { actorId: p.userId, action: "clinic.details", entityType: "clinic", entityId: id });
  return { ok: true, key: c!.key, slugs: await slugsOf(db, id) };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Opening days: the previous rows are archived and the new set inserted (no DELETE). */
export async function saveClinicHours(db: Db, p: Principal, id: string, days: { weekday: number; opens: string; closes: string }[], now = new Date()): Promise<Result> {
  if (!can(p, "clinic.edit_hours", id)) return { ok: false, error: "notFound" };
  for (const d of days) if (!(d.weekday >= 0 && d.weekday <= 6) || !TIME.test(d.opens) || !TIME.test(d.closes) || d.opens >= d.closes) return { ok: false, error: "badHours" };
  await db.transaction(async (tx) => {
    await tx.update(s.clinicHours).set({ archivedAt: now, archivedBy: p.userId }).where(and(eq(s.clinicHours.clinicId, id), isNull(s.clinicHours.archivedAt)));
    if (days.length) await tx.insert(s.clinicHours).values(days.map((d) => ({ clinicId: id, weekday: d.weekday, opensAt: d.opens, closesAt: d.closes })));
  });
  const [c] = await db.select({ key: s.clinic.key }).from(s.clinic).where(eq(s.clinic.id, id));
  await audit(db, { actorId: p.userId, action: "clinic.hours", entityType: "clinic", entityId: id, diff: { days } });
  return { ok: true, key: c!.key, slugs: await slugsOf(db, id) };
}

export async function addClosure(db: Db, p: Principal, id: string, input: { date: string; reasonAr: string; reasonEn: string }): Promise<Result> {
  if (!can(p, "clinic.edit_hours", id)) return { ok: false, error: "notFound" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return { ok: false, error: "badDate" };
  await db.insert(s.clinicClosure).values({ clinicId: id, date: input.date, reason: { ar: input.reasonAr.trim().slice(0, 120), en: input.reasonEn.trim().slice(0, 120) } });
  const [c] = await db.select({ key: s.clinic.key }).from(s.clinic).where(eq(s.clinic.id, id));
  await audit(db, { actorId: p.userId, action: "clinic.closure_added", entityType: "clinic", entityId: id, diff: { date: input.date } });
  return { ok: true, key: c!.key, slugs: await slugsOf(db, id) };
}

export async function archiveClosure(db: Db, p: Principal, closureId: string, now = new Date()): Promise<Result> {
  const [cl] = await db.select().from(s.clinicClosure).where(eq(s.clinicClosure.id, closureId));
  if (!cl || !can(p, "clinic.edit_hours", cl.clinicId)) return { ok: false, error: "notFound" };
  await db.update(s.clinicClosure).set({ archivedAt: now, archivedBy: p.userId }).where(eq(s.clinicClosure.id, closureId));
  const [c] = await db.select({ key: s.clinic.key }).from(s.clinic).where(eq(s.clinic.id, cl.clinicId));
  await audit(db, { actorId: p.userId, action: "clinic.closure_archived", entityType: "clinic", entityId: cl.clinicId, diff: { date: cl.date } });
  return { ok: true, key: c!.key, slugs: await slugsOf(db, cl.clinicId) };
}
