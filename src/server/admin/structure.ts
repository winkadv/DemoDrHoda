import { and, asc, eq, isNull, ne } from "drizzle-orm";
import * as s from "@/server/db/schema";
import type { Db } from "@/server/queries";
import { can, type Principal } from "@/server/rbac/principal";
import type { Permission } from "@/server/rbac/permissions";
import { audit } from "@/server/auth/accounts";
import type { Change } from "@/server/revalidate/graph";

/**
 * Phase 6d: techniques, process steps, navigation, redirects, and assigning bookings and leads to
 * staff. Archive instead of delete; every save audited, content saves keep a revision.
 */
export type Saved = { ok: true; change: Change } | { ok: false; error: string };
const clean = (v: unknown, max: number) => String(v ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);

/* ------------------------------------------------------------------ techniques */

export async function listTechniquesAdmin(db: Db) {
  const rows = await db.select().from(s.technique).where(isNull(s.technique.archivedAt)).orderBy(asc(s.technique.sort));
  const tr = await db.select().from(s.techniqueTranslation);
  return rows.map((t) => ({ ...t, ar: tr.find((x) => x.techniqueId === t.id && x.locale === "ar")!, en: tr.find((x) => x.techniqueId === t.id && x.locale === "en")! }));
}

export const TECHNIQUE_FIELDS = ["name", "tag", "bookingSubtitle", "lead", "description", "bestSuitedFor", "goal", "metaTitle", "metaDescription"] as const;
const REQUIRED = new Set(["name", "tag", "bookingSubtitle", "description", "bestSuitedFor", "goal"]);
export type TechniqueSide = Record<(typeof TECHNIQUE_FIELDS)[number], string> & { bullets: string };

/** Texts of one technique in both languages. Slugs and brand names stay fixed (URLs and the brand). */
export async function saveTechnique(db: Db, p: Principal, id: string, input: { ar: TechniqueSide; en: TechniqueSide; intensity: number }): Promise<Saved> {
  if (!can(p, "technique.edit")) return { ok: false, error: "notFound" };
  const all = await listTechniquesAdmin(db);
  const t = all.find((x) => x.id === id);
  if (!t) return { ok: false, error: "notFound" };
  if (![1, 2, 3].includes(input.intensity)) return { ok: false, error: "required" };
  for (const l of ["ar", "en"] as const) for (const f of REQUIRED) if (!clean(input[l][f as keyof TechniqueSide], 2000)) return { ok: false, error: "required" };
  for (const l of ["ar", "en"] as const) {
    const side = input[l];
    await db.update(s.techniqueTranslation).set({
      name: clean(side.name, 80), tag: clean(side.tag, 120), bookingSubtitle: clean(side.bookingSubtitle, 160), lead: clean(side.lead, 600) || null,
      description: clean(side.description, 2000), bestSuitedFor: clean(side.bestSuitedFor, 300), goal: clean(side.goal, 300),
      bullets: clean(side.bullets, 3000).split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12),
      metaTitle: clean(side.metaTitle, 120) || null, metaDescription: clean(side.metaDescription, 300) || null, contentUpdatedAt: new Date(),
    }).where(and(eq(s.techniqueTranslation.techniqueId, id), eq(s.techniqueTranslation.locale, l)));
  }
  await db.update(s.technique).set({ intensity: input.intensity }).where(eq(s.technique.id, id));
  await db.insert(s.revision).values({ entityType: "technique", entityId: id, snapshot: input, authorId: p.userId });
  await audit(db, { actorId: p.userId, action: "technique.updated", entityType: "technique", entityId: id });
  const clinicTr = await db.select({ clinicId: s.clinicTranslation.clinicId, locale: s.clinicTranslation.locale, slug: s.clinicTranslation.slug }).from(s.clinicTranslation);
  const clinicIds = [...new Set(clinicTr.map((c) => c.clinicId))];
  return {
    ok: true,
    change: {
      type: "technique", key: t.key, slugs: { ar: t.ar.slug, en: t.en.slug },
      siblingSlugs: all.filter((x) => x.id !== id).map((x) => ({ ar: x.ar.slug, en: x.en.slug })),
      linkedArticles: [],
      clinicSlugs: clinicIds.map((c) => ({ ar: clinicTr.find((x) => x.clinicId === c && x.locale === "ar")?.slug ?? "", en: clinicTr.find((x) => x.clinicId === c && x.locale === "en")?.slug ?? "" })),
    },
  };
}

/* ------------------------------------------------------------------ process steps */

export async function listProcessAdmin(db: Db) {
  return db.select().from(s.processStep).where(isNull(s.processStep.archivedAt)).orderBy(asc(s.processStep.sort));
}

export async function saveProcessStep(db: Db, p: Principal, id: string, input: { numberLabel: { ar: string; en: string }; title: { ar: string; en: string }; body: { ar: string; en: string }; bullets: { ar: string; en: string } }): Promise<Saved> {
  if (!can(p, "process.edit")) return { ok: false, error: "notFound" };
  const [row] = await db.select().from(s.processStep).where(eq(s.processStep.id, id));
  if (!row) return { ok: false, error: "notFound" };
  const L = (v: { ar: string; en: string }, max: number) => ({ ar: clean(v.ar, max), en: clean(v.en, max) });
  const title = L(input.title, 160), body = L(input.body, 2000), numberLabel = L(input.numberLabel, 40);
  if (!title.ar || !title.en || !body.ar || !body.en || !numberLabel.ar || !numberLabel.en) return { ok: false, error: "required" };
  const ar = clean(input.bullets.ar, 2000).split("\n").map((x) => x.trim()).filter(Boolean);
  const en = clean(input.bullets.en, 2000).split("\n").map((x) => x.trim()).filter(Boolean);
  // The design shows the same number of bullets in both languages.
  if (ar.length !== en.length) return { ok: false, error: "bulletsMismatch" };
  const bullets = ar.map((x, i) => ({ ar: x, en: en[i]! }));
  await db.update(s.processStep).set({ numberLabel, title, body, bullets }).where(eq(s.processStep.id, id));
  await db.insert(s.revision).values({ entityType: "process_step", entityId: id, snapshot: { numberLabel, title, body, bullets }, authorId: p.userId });
  await audit(db, { actorId: p.userId, action: "process.updated", entityType: "process_step", entityId: id });
  return { ok: true, change: { type: "process" } };
}

/* ------------------------------------------------------------------ navigation */

export async function listNavAdmin(db: Db) {
  return db.select().from(s.navItem).orderBy(asc(s.navItem.location), asc(s.navItem.sort));
}

/** Labels, order and visibility (archive) of menu items. Targets stay as designed. */
export async function saveNavItem(db: Db, p: Principal, id: string, input: { labelAr: string; labelEn: string; sort: number; hidden: boolean }, now = new Date()): Promise<Saved> {
  if (!can(p, "nav.edit")) return { ok: false, error: "notFound" };
  const label = { ar: clean(input.labelAr, 80), en: clean(input.labelEn, 80) };
  if (!label.ar || !label.en) return { ok: false, error: "required" };
  const done = await db.update(s.navItem).set({ label, sort: Number.isFinite(input.sort) ? input.sort : 0, ...(input.hidden ? { archivedAt: now, archivedBy: p.userId } : { archivedAt: null, archivedBy: null }) }).where(eq(s.navItem.id, id)).returning({ id: s.navItem.id });
  if (!done.length) return { ok: false, error: "notFound" };
  await audit(db, { actorId: p.userId, action: "nav.updated", entityType: "nav_item", entityId: id });
  return { ok: true, change: { type: "nav" } };
}

/* ------------------------------------------------------------------ redirects */

export async function listRedirectsAdmin(db: Db) {
  return db.select().from(s.redirect).orderBy(asc(s.redirect.fromPath));
}

const PATH = /^\/(ar|en)(\/[a-z0-9\-._~%/]*)?$/i;

export async function saveRedirect(db: Db, p: Principal, id: string | null, input: { from: string; to: string; status: number }): Promise<Saved> {
  if (!can(p, id ? "redirects.edit" : "redirects.create")) return { ok: false, error: "notFound" };
  const from = clean(input.from, 300).replace(/\/+$/, ""), to = clean(input.to, 300).replace(/(.)\/+$/, "$1");
  if (!PATH.test(from) || !PATH.test(to) || from === to) return { ok: false, error: "badPath" };
  if (![301, 302].includes(input.status)) return { ok: false, error: "badPath" };
  // A chain (A > B while B > C exists) would send visitors around; refuse it.
  const [loop] = await db.select().from(s.redirect).where(and(eq(s.redirect.fromPath, to), isNull(s.redirect.archivedAt)));
  if (loop) return { ok: false, error: "chain" };
  const [dupe] = await db.select().from(s.redirect).where(and(eq(s.redirect.fromPath, from), id ? ne(s.redirect.id, id) : undefined));
  if (dupe) return { ok: false, error: "duplicate" };
  if (id) {
    const done = await db.update(s.redirect).set({ fromPath: from, toPath: to, status: input.status }).where(eq(s.redirect.id, id)).returning({ id: s.redirect.id });
    if (!done.length) return { ok: false, error: "notFound" };
  } else {
    await db.insert(s.redirect).values({ fromPath: from, toPath: to, status: input.status, createdBy: p.userId });
  }
  await audit(db, { actorId: p.userId, action: id ? "redirect.updated" : "redirect.created", entityType: "redirect", entityId: id, diff: { from, to } });
  return { ok: true, change: { type: "redirects" } };
}

export async function setRedirectArchived(db: Db, p: Principal, id: string, archived: boolean, now = new Date()): Promise<Saved> {
  if (!can(p, "redirects.delete")) return { ok: false, error: "notFound" };
  const done = await db.update(s.redirect).set(archived ? { archivedAt: now, archivedBy: p.userId } : { archivedAt: null, archivedBy: null }).where(eq(s.redirect.id, id)).returning({ id: s.redirect.id });
  if (!done.length) return { ok: false, error: "notFound" };
  await audit(db, { actorId: p.userId, action: archived ? "redirect.archived" : "redirect.restored", entityType: "redirect", entityId: id });
  return { ok: true, change: { type: "redirects" } };
}

/* ------------------------------------------------------------------ assignment */

/** Staff who may be assigned: active users holding `need` (for the clinic, when given). */
export async function assignableStaff(db: Db, need: Permission, clinicId: string | null, load: (db: Db, id: string) => Promise<Principal | null>) {
  const users = await db.select({ id: s.user.id, name: s.user.name }).from(s.user).where(isNull(s.user.disabledAt));
  const out: { id: string; name: string }[] = [];
  for (const u of users) {
    const p = await load(db, u.id);
    if (p && !p.mustChangePassword && can(p, need, clinicId)) out.push(u);
  }
  return out;
}

export type Assigned = { ok: true } | { ok: false; error: string };

export async function assignBooking(db: Db, p: Principal, bookingId: string, assigneeId: string | null, load: (db: Db, id: string) => Promise<Principal | null>): Promise<Assigned> {
  const [b] = await db.select().from(s.bookingRequest).where(eq(s.bookingRequest.id, bookingId));
  if (!b || !can(p, "booking.edit", b.clinicId)) return { ok: false, error: "notFound" };
  if (assigneeId) {
    const target = await load(db, assigneeId);
    if (!target || !can(target, "booking.view", b.clinicId)) return { ok: false, error: "badAssignee" };
  }
  await db.update(s.bookingRequest).set({ assignedTo: assigneeId }).where(eq(s.bookingRequest.id, bookingId));
  await audit(db, { actorId: p.userId, action: "booking.assigned", entityType: "booking_request", entityId: bookingId, diff: { to: assigneeId } });
  return { ok: true };
}

export async function assignLead(db: Db, p: Principal, leadId: string, assigneeId: string | null, load: (db: Db, id: string) => Promise<Principal | null>): Promise<Assigned> {
  if (!can(p, "lead.edit")) return { ok: false, error: "notFound" };
  const [l] = await db.select({ id: s.phoneLead.id }).from(s.phoneLead).where(eq(s.phoneLead.id, leadId));
  if (!l) return { ok: false, error: "notFound" };
  if (assigneeId) {
    const target = await load(db, assigneeId);
    if (!target || !can(target, "lead.view")) return { ok: false, error: "badAssignee" };
  }
  await db.update(s.phoneLead).set({ assignedTo: assigneeId }).where(eq(s.phoneLead.id, leadId));
  await audit(db, { actorId: p.userId, action: "lead.assigned", entityType: "phone_lead", entityId: leadId, diff: { to: assigneeId } });
  return { ok: true };
}

