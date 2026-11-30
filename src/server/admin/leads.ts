import { and, asc, count, desc, eq, isNull, type SQL } from "drizzle-orm";
import * as s from "@/server/db/schema";
import { loadSettings, type Db } from "@/server/queries";
import { can, type Principal } from "@/server/rbac/principal";
import { decrypt, encrypt } from "@/server/crypto";
import { audit } from "@/server/auth/accounts";
import { fillTemplate, readTemplates, staffWhatsAppUrl } from "@/lib/whatsapp";
import { csvCell, PAGE, type Keys, type Result } from "./bookings";

/**
 * Phone leads ("leave your number", v0.6) in the admin (Phase 6b). Separate permissions from
 * bookings (lead.*). The number is decrypted only with lead.view_pii. Nothing is deleted.
 */
export const LEAD_STATUSES = ["new", "contacted"] as const;
type LeadStatus = (typeof LEAD_STATUSES)[number];

const safeDecrypt = (v: string | null | undefined, keys: Keys) => {
  if (!v) return "";
  try { return decrypt(v, keys.ring); } catch { return ""; }
};

export async function listLeads(db: Db, p: Principal, f: { status?: string; page?: number; archived?: boolean; mine?: boolean }, keys: Keys) {
  if (!can(p, "lead.view")) return { total: 0, page: 1, rows: [] };
  const where: (SQL | undefined)[] = [f.archived ? undefined : isNull(s.phoneLead.archivedAt)];
  if (f.status && (LEAD_STATUSES as readonly string[]).includes(f.status)) where.push(eq(s.phoneLead.status, f.status as LeadStatus));
  if (f.mine) where.push(eq(s.phoneLead.assignedTo, p.userId));
  const cond = and(...where);
  const page = Math.max(1, f.page ?? 1);
  const [total] = await db.select({ n: count() }).from(s.phoneLead).where(cond);
  const rows = await db.select().from(s.phoneLead).where(cond).orderBy(desc(s.phoneLead.createdAt)).limit(PAGE).offset((page - 1) * PAGE);
  const pii = can(p, "lead.view_pii");
  return { total: total?.n ?? 0, page, rows: rows.map((r) => ({ id: r.id, status: r.status, locale: r.locale, pagePath: r.pagePath, createdAt: r.createdAt, archivedAt: r.archivedAt, phone: pii ? safeDecrypt(r.phoneEnc, keys) : null })) };
}

export async function getLead(db: Db, p: Principal, id: string, keys: Keys) {
  if (!can(p, "lead.view") || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [r] = await db.select().from(s.phoneLead).where(eq(s.phoneLead.id, id));
  if (!r) return null;
  const pii = can(p, "lead.view_pii");
  const events = await db.select({ e: s.phoneLeadStatusEvent, actor: s.user.name }).from(s.phoneLeadStatusEvent).leftJoin(s.user, eq(s.user.id, s.phoneLeadStatusEvent.actorId)).where(eq(s.phoneLeadStatusEvent.leadId, id)).orderBy(asc(s.phoneLeadStatusEvent.createdAt));
  const notes = await db.select({ n: s.phoneLeadNote, author: s.user.name }).from(s.phoneLeadNote).leftJoin(s.user, eq(s.user.id, s.phoneLeadNote.authorId)).where(eq(s.phoneLeadNote.leadId, id)).orderBy(asc(s.phoneLeadNote.createdAt));
  return {
    ...r, pii,
    phone: pii ? safeDecrypt(r.phoneEnc, keys) : null,
    events: events.map(({ e, actor }) => ({ id: e.id, from: e.fromStatus, to: e.toStatus, at: e.createdAt, actor, note: e.noteEnc && pii ? safeDecrypt(e.noteEnc, keys) : null })),
    notes: notes.map(({ n, author }) => ({ id: n.id, at: n.createdAt, author, body: safeDecrypt(n.bodyEnc, keys) })),
  };
}

export async function setLeadStatus(db: Db, p: Principal, id: string, to: string, note: string, keys: Keys): Promise<Result> {
  if (!can(p, "lead.edit")) return { ok: false, error: "notFound" };
  const [r] = await db.select().from(s.phoneLead).where(eq(s.phoneLead.id, id));
  if (!r) return { ok: false, error: "notFound" };
  if (!(LEAD_STATUSES as readonly string[]).includes(to)) return { ok: false, error: "badStatus" };
  if (r.status === to) return { ok: false, error: "sameStatus" };
  const clean = note.trim().slice(0, 2000);
  await db.transaction(async (tx) => {
    await tx.update(s.phoneLead).set({ status: to as LeadStatus }).where(eq(s.phoneLead.id, id));
    await tx.insert(s.phoneLeadStatusEvent).values({ leadId: id, fromStatus: r.status, toStatus: to as LeadStatus, actorId: p.userId, noteEnc: clean ? encrypt(clean, keys.ring) : null });
  });
  await audit(db, { actorId: p.userId, action: "lead.status", entityType: "phone_lead", entityId: id, diff: { from: r.status, to } });
  return { ok: true };
}

export async function addLeadNote(db: Db, p: Principal, id: string, body: string, keys: Keys): Promise<Result> {
  if (!can(p, "lead.add_note")) return { ok: false, error: "notFound" };
  const [r] = await db.select({ id: s.phoneLead.id }).from(s.phoneLead).where(eq(s.phoneLead.id, id));
  if (!r) return { ok: false, error: "notFound" };
  const clean = body.trim().slice(0, 4000);
  if (!clean) return { ok: false, error: "emptyNote" };
  await db.insert(s.phoneLeadNote).values({ leadId: id, authorId: p.userId, bodyEnc: encrypt(clean, keys.ring) });
  await audit(db, { actorId: p.userId, action: "lead.note", entityType: "phone_lead", entityId: id });
  return { ok: true };
}

export async function setLeadArchived(db: Db, p: Principal, id: string, archived: boolean, now = new Date()): Promise<Result> {
  if (!can(p, "lead.delete")) return { ok: false, error: "notFound" };
  const [r] = await db.select({ id: s.phoneLead.id }).from(s.phoneLead).where(eq(s.phoneLead.id, id));
  if (!r) return { ok: false, error: "notFound" };
  await db.update(s.phoneLead).set(archived ? { archivedAt: now, archivedBy: p.userId } : { archivedAt: null, archivedBy: null }).where(eq(s.phoneLead.id, id));
  await audit(db, { actorId: p.userId, action: archived ? "lead.archived" : "lead.restored", entityType: "phone_lead", entityId: id });
  return { ok: true };
}

export async function leadWhatsApp(db: Db, p: Principal, lead: { phone: string | null; locale: "ar" | "en" }) {
  if (!lead.phone || !can(p, "lead.whatsapp") || !can(p, "lead.view_pii")) return null;
  const templates = readTemplates((await loadSettings(db))["whatsapp.templates"]);
  return staffWhatsAppUrl(lead.phone, fillTemplate(templates.lead[lead.locale], {}));
}

export async function leadsCsv(db: Db, p: Principal, keys: Keys) {
  const rows = await db.select().from(s.phoneLead).where(isNull(s.phoneLead.archivedAt)).orderBy(desc(s.phoneLead.createdAt));
  const pii = can(p, "lead.view_pii");
  const lines = [["created_at", "status", "locale", "page", "phone"].join(",")];
  for (const r of rows) lines.push([r.createdAt.toISOString(), r.status, r.locale, r.pagePath ?? "", pii ? safeDecrypt(r.phoneEnc, keys) : ""].map((x) => csvCell(String(x))).join(","));
  await audit(db, { actorId: p.userId, action: "lead.exported", entityType: "phone_lead", diff: { rows: rows.length } });
  return lines.join("\r\n") + "\r\n";
}
