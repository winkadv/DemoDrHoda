// Phase 6b: bookings, phone leads, contacts and clinics in the admin, against real Postgres.
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, isNull } from "drizzle-orm";
import * as s from "@/server/db/schema";
import { seed } from "../../scripts/seed/seed";
import { createBookingRequest } from "@/server/booking/create";
import { createPhoneLead } from "@/server/leads/create";
import { createAccount } from "@/server/auth/accounts";
import { loadPrincipal, type Principal } from "@/server/rbac/principal";
import { addBookingNote, bookingsCsv, bookingWhatsApp, getBooking, listBookings, setBookingArchived, setBookingStatus } from "@/server/admin/bookings";
import { addLeadNote, getLead, leadWhatsApp, listLeads, setLeadStatus } from "@/server/admin/leads";
import { addClosure, archiveClosure, getClinicAdmin, listClinicsAdmin, saveClinicContacts, saveClinicHours } from "@/server/admin/clinics";
import { saveTemplates, settingsForm } from "@/server/admin/settings";
import { availableDays } from "@/lib/booking-engine";
import { parseKeyRing } from "@/server/crypto";
import { RateLimiter } from "@/server/rate-limit";
import { uuidv7 } from "@/server/db/uuid";
import { bookingWorkload, overview } from "@/server/admin/stats";
import { createTestDb, type TestDb } from "./helpers";

let t: TestDb;
let db: ReturnType<TestDb["appDb"]>;
const ring = parseKeyRing(`k1:${randomBytes(32).toString("base64")}`);
const keys = { ring };
const bidxKey = randomBytes(32).toString("hex");
let owner: Principal, tantaStaff: Principal, leadHandler: Principal, nobody: Principal;
let clinics: Record<string, string>;
const ids: Record<string, string> = {};

async function principalWith(roleKey: string | null, clinicId: string | null, grants: { permission: string; clinicId: string | null }[] = []) {
  const roleRows = roleKey ? await db.select().from(s.role).where(eq(s.role.key, roleKey)) : [];
  const res = await createAccount(db, owner, { name: `User ${roleKey}`, username: `u${randomBytes(3).toString("hex")}`, adminLocale: "en", roles: roleRows.map((r) => ({ roleId: r.id, clinicId })), grants });
  const id = res.ok ? res.userId : "";
  await db.update(s.user).set({ mustChangePassword: false }).where(eq(s.user.id, id));
  return (await loadPrincipal(db, id))!;
}

beforeAll(async () => {
  t = await createTestDb();
  db = t.appDb();
  await seed(db, { log: () => {} });
  clinics = Object.fromEntries((await db.select().from(s.clinic)).map((c) => [c.key, c.id]));
  // Owner bootstrap (as owner:create does).
  const ownerId = uuidv7();
  await db.insert(s.user).values({ id: ownerId, name: "Owner", username: "owner", mustChangePassword: false });
  const [ownerRole] = await db.select().from(s.role).where(eq(s.role.key, "owner"));
  await db.insert(s.userRole).values({ userId: ownerId, roleId: ownerRole!.id });
  owner = (await loadPrincipal(db, ownerId))!;
  tantaStaff = await principalWith("clinic_staff", clinics.tanta!);
  leadHandler = await principalWith("lead_handler", null);
  nobody = await principalWith(null, null);
  // Data: one booking in Tanta (Arabic), one in Cairo, and a lead.
  const ctx = (ip: string) => ({ ip, keys: { ring, bidxKey }, limiter: new RateLimiter(), elapsedMs: 9000, now: new Date("2026-10-14T08:00:00Z") });
  const day = (weekdays: number[]) => availableDays("2026-10-14", { weekdays })[0];
  const b1 = await createBookingRequest(db, { clinic: "tanta", technique: "less", date: day([0, 1, 3]), age: "41", conditions: ["diabetes"], consent: true, name: "منى أحمد", phone: "0120 123 4567", locale: "ar", source: "overlay", website: "" }, ctx("1.1.1.1"));
  const b2 = await createBookingRequest(db, { clinic: "cairo", technique: "shot", date: day([6]), age: "30", conditions: ["none"], consent: true, name: "=HYPERLINK(\"x\")", phone: "01001112222", locale: "en", source: "book_page", website: "" }, ctx("2.2.2.2"));
  const rows = await db.select().from(s.bookingRequest);
  ids.tanta = rows.find((r) => r.ref === (b1.ok ? b1.ref : ""))!.id;
  ids.cairo = rows.find((r) => r.ref === (b2.ok ? b2.ref : ""))!.id;
  await createPhoneLead(db, { phone: "0155 444 3333", locale: "ar", pagePath: "/ar" }, { ip: "3.3.3.3", keys: { ring, bidxKey }, limiter: new RateLimiter(), elapsedMs: 9000 });
  ids.lead = (await db.select().from(s.phoneLead))[0]!.id;
});
afterAll(async () => { await t?.drop(); });

describe("bookings: clinic scope and personal data", () => {
  it("Tanta staff list and open only Tanta requests; Cairo does not exist for them", async () => {
    const list = await listBookings(db, tantaStaff, {}, keys);
    expect(list.rows.map((r) => r.id)).toEqual([ids.tanta]);
    expect(list.rows[0]!.name).toBe("منى أحمد");
    expect(await getBooking(db, tantaStaff, ids.cairo!, keys)).toBeNull();
    // Asking for another clinic in the filter still returns nothing.
    expect((await listBookings(db, tantaStaff, { clinicId: clinics.cairo }, keys)).rows).toEqual([]);
  });
  it("without booking.view_pii the patient data stays encrypted", async () => {
    const viewer = await principalWith(null, null, [{ permission: "booking.view", clinicId: null }]);
    const b = await getBooking(db, viewer, ids.tanta!, keys);
    expect(b!.pii).toBe(false);
    expect(b!.name).toBeNull();
    expect(b!.phone).toBeNull();
    expect((await listBookings(db, viewer, {}, keys)).rows.every((r) => r.name === null)).toBe(true);
  });
  it("a user with no permissions sees nothing", async () => {
    expect((await listBookings(db, nobody, {}, keys)).rows).toEqual([]);
    expect(await getBooking(db, nobody, ids.tanta!, keys)).toBeNull();
    expect((await listLeads(db, nobody, {}, keys)).rows).toEqual([]);
  });
});

describe("admin overview and request discovery", () => {
  it("summaries and queues respect clinic scope without exposing patient data", async () => {
    const all = await overview(db, owner);
    expect(all.newBookings).toBe(2);
    expect(all.workload).toEqual({ new: 2 });
    const scoped = await overview(db, tantaStaff);
    expect(scoped.workload).toEqual({ new: 1 });
    expect(scoped.recent.map((r) => r.id)).toEqual([ids.tanta]);
    expect(scoped.clinics.map((r) => r.id)).toEqual([clinics.tanta]);
    expect(scoped.newLeads).toBeUndefined();
    expect(scoped.activity).toBeUndefined();
    expect(scoped.recent[0]).not.toHaveProperty("phoneEnc");
    const none = await overview(db, nobody);
    expect(none.workload).toBeUndefined();
    expect(none.recent).toEqual([]);
    expect(none.clinics).toEqual([]);
    expect(none.activity).toBeUndefined();
  });
  it("status totals follow the active clinic and reference filters", async () => {
    expect(await bookingWorkload(db, owner, { clinicId: clinics.tanta })).toEqual({ new: 1 });
    const booking = (await getBooking(db, owner, ids.cairo!, keys))!;
    expect(await bookingWorkload(db, owner, { q: booking.ref })).toEqual({ new: 1 });
    expect(await bookingWorkload(db, tantaStaff, { clinicId: clinics.cairo })).toEqual({});
  });
  it("today and upcoming queues use Cairo calendar dates and exclude cancelled requests", async () => {
    const originals = await db.select({ id: s.bookingRequest.id, requestedDate: s.bookingRequest.requestedDate, status: s.bookingRequest.status }).from(s.bookingRequest);
    const result = await t.query(t.appUrl, "SELECT (now() AT TIME ZONE 'Africa/Cairo')::date::text AS today");
    const today = result.rows[0].today as string;
    try {
      await db.update(s.bookingRequest).set({ requestedDate: today, status: "confirmed" }).where(eq(s.bookingRequest.id, ids.tanta!));
      await db.update(s.bookingRequest).set({ requestedDate: today, status: "cancelled" }).where(eq(s.bookingRequest.id, ids.cairo!));
      const summary = await overview(db, owner);
      expect(summary.summary?.today).toBe(1);
      expect(summary.upcoming.map((r) => r.id)).toEqual([ids.tanta]);
    } finally {
      for (const row of originals) await db.update(s.bookingRequest).set({ requestedDate: row.requestedDate, status: row.status }).where(eq(s.bookingRequest.id, row.id));
    }
  });
  it("archived requests are excluded from overview and restored without data loss", async () => {
    await setBookingArchived(db, owner, ids.tanta!, true);
    try {
      const scoped = await overview(db, tantaStaff);
      expect(scoped.newBookings).toBe(0);
      expect(scoped.recent).toEqual([]);
      expect(scoped.upcoming).toEqual([]);
    } finally { await setBookingArchived(db, owner, ids.tanta!, false); }
  });
  it("reference search is literal and cannot cross clinic permissions", async () => {
    const booking = (await getBooking(db, owner, ids.cairo!, keys))!;
    expect((await listBookings(db, owner, { q: booking.ref.slice(-5) }, keys)).rows.map((r) => r.id)).toEqual([ids.cairo]);
    expect((await listBookings(db, tantaStaff, { q: booking.ref }, keys)).total).toBe(0);
    expect((await listBookings(db, owner, { q: "%" }, keys)).total).toBe(0);
    expect((await listBookings(db, owner, { status: "follow-up" }, keys)).total).toBe(2);
  });
});

describe("booking status, notes, archive", () => {
  it("New > Contacted > Confirmed writes two append-only events with actor; Cancelled from any status", async () => {
    expect(await setBookingStatus(db, tantaStaff, ids.tanta!, "contacted", "Called, no answer", keys)).toEqual({ ok: true });
    expect(await setBookingStatus(db, tantaStaff, ids.tanta!, "confirmed", "", keys)).toEqual({ ok: true });
    expect(await setBookingStatus(db, tantaStaff, ids.tanta!, "confirmed", "", keys)).toEqual({ ok: false, error: "sameStatus" });
    const b = await getBooking(db, owner, ids.tanta!, keys);
    expect(b!.events.map((e) => [e.from, e.to])).toEqual([[null, "new"], ["new", "contacted"], ["contacted", "confirmed"]]);
    expect(b!.events[1]!.note).toBe("Called, no answer");
    expect(b!.events[1]!.actor).toBe("User clinic_staff");
    expect(await setBookingStatus(db, owner, ids.cairo!, "cancelled", "", keys)).toEqual({ ok: true });
    // Tanta staff cannot change a Cairo request.
    expect(await setBookingStatus(db, tantaStaff, ids.cairo!, "new", "", keys)).toEqual({ ok: false, error: "notFound" });
  });
  it("notes are appended and encrypted; history cannot be edited by the app role", async () => {
    expect(await addBookingNote(db, tantaStaff, ids.tanta!, "Prefers afternoon", keys)).toEqual({ ok: true });
    const [n] = await db.select().from(s.bookingNote);
    expect(n!.bodyEnc).not.toContain("afternoon");
    expect((await getBooking(db, tantaStaff, ids.tanta!, keys))!.notes[0]!.body).toBe("Prefers afternoon");
    await expect(t.query(t.appUrl, "UPDATE booking_note SET body_enc = 'x'")).rejects.toThrow(/permission denied/);
  });
  it("archive needs booking.delete, keeps the row, and can be undone", async () => {
    expect(await setBookingArchived(db, tantaStaff, ids.tanta!, true)).toEqual({ ok: false, error: "notFound" });
    expect(await setBookingArchived(db, owner, ids.tanta!, true)).toEqual({ ok: true });
    expect((await listBookings(db, owner, {}, keys)).rows.some((r) => r.id === ids.tanta)).toBe(false);
    expect((await db.select().from(s.bookingRequest).where(eq(s.bookingRequest.id, ids.tanta!))).length).toBe(1);
    expect(await setBookingArchived(db, owner, ids.tanta!, false)).toEqual({ ok: true });
  });
});

describe("staff WhatsApp and export", () => {
  it("the WhatsApp link uses the patient's digits and an Arabic message with encoded line breaks", async () => {
    const b = (await getBooking(db, tantaStaff, ids.tanta!, keys))!;
    const url = (await bookingWhatsApp(db, tantaStaff, b, { clinic: "طنطا", technique: "Elite Less" }))!;
    expect(url.startsWith("https://wa.me/201201234567?text=")).toBe(true);
    const text = decodeURIComponent(url.split("?text=")[1]!);
    expect(text).toContain("منى أحمد");
    expect(text).toContain(b.ref);
    expect(text).toContain("\n");
    expect(url).toContain("%0A");
    expect(url).not.toMatch(/[؀-ۿ\s]/);
  });
  it("editing the template changes the next message", async () => {
    const tpl = (await settingsForm(db)).templates;
    expect(await saveTemplates(db, owner, { ...tpl, booking: { ...tpl.booking, ar: "مرحبا {name}\nرقم {ref}" } })).toEqual({ ok: true });
    const b = (await getBooking(db, tantaStaff, ids.tanta!, keys))!;
    expect(decodeURIComponent((await bookingWhatsApp(db, tantaStaff, b, { clinic: "", technique: "" }))!.split("?text=")[1]!)).toBe(`مرحبا منى أحمد\nرقم ${b.ref}`);
    expect(await saveTemplates(db, tantaStaff, tpl)).toEqual({ ok: false, error: "notFound" });
  });
  it("no WhatsApp button without the permissions", async () => {
    const viewer = await principalWith(null, null, [{ permission: "booking.view", clinicId: null }, { permission: "booking.whatsapp", clinicId: null }]);
    const b = (await getBooking(db, viewer, ids.tanta!, keys))!;
    expect(await bookingWhatsApp(db, viewer, b, { clinic: "", technique: "" })).toBeNull();
  });
  it("CSV export follows the clinic scope and neutralizes spreadsheet formulas", async () => {
    const all = await bookingsCsv(db, owner, keys);
    expect(all).toContain(`"'=HYPERLINK(""x"")"`);
    const scoped = await bookingsCsv(db, await principalWith(null, null, [{ permission: "booking.export", clinicId: clinics.tanta! }, { permission: "booking.view_pii", clinicId: clinics.tanta! }]), keys);
    expect(scoped.trim().split("\r\n")).toHaveLength(2);
    expect(scoped).toContain("منى أحمد");
  });
});

describe("phone leads are separate from bookings", () => {
  it("lead handlers see leads and never bookings; clinic staff never see leads", async () => {
    expect((await listLeads(db, leadHandler, {}, keys)).rows[0]!.phone).toBe("+201554443333");
    expect((await listBookings(db, leadHandler, {}, keys)).rows).toEqual([]);
    expect(await getLead(db, tantaStaff, ids.lead!, keys)).toBeNull();
    expect(await setLeadStatus(db, tantaStaff, ids.lead!, "contacted", "", keys)).toEqual({ ok: false, error: "notFound" });
  });
  it("status New > Contacted with history, notes, and an Arabic WhatsApp message", async () => {
    expect(await setLeadStatus(db, leadHandler, ids.lead!, "contacted", "Will call back", keys)).toEqual({ ok: true });
    expect(await addLeadNote(db, leadHandler, ids.lead!, "Asked about Elite Plus", keys)).toEqual({ ok: true });
    const lead = (await getLead(db, leadHandler, ids.lead!, keys))!;
    expect(lead.events.map((e) => e.to)).toEqual(["new", "contacted"]);
    expect(lead.notes[0]!.body).toBe("Asked about Elite Plus");
    const url = (await leadWhatsApp(db, leadHandler, lead))!;
    expect(url.startsWith("https://wa.me/201554443333?text=")).toBe(true);
    expect(decodeURIComponent(url.split("?text=")[1]!)).toMatch(/[؀-ۿ]/);
    await expect(t.query(t.appUrl, "DELETE FROM phone_lead_note")).rejects.toThrow(/permission denied/);
  });
});

describe("clinics", () => {
  it("clinic staff see and edit only their clinic", async () => {
    expect((await listClinicsAdmin(db, tantaStaff, "en")).map((c) => c.key)).toEqual(["tanta"]);
    expect(await getClinicAdmin(db, tantaStaff, clinics.cairo!)).toBeNull();
    expect(await saveClinicContacts(db, tantaStaff, clinics.cairo!, { phone: "", whatsapp: "", mapUrl: "", gbpUrl: "", lat: "", lng: "" })).toEqual({ ok: false, error: "notFound" });
  });
  it("contacts are validated and normalized", async () => {
    expect(await saveClinicContacts(db, tantaStaff, clinics.tanta!, { phone: "040 333 4444", whatsapp: "0100 111 2222", mapUrl: "http://x", gbpUrl: "", lat: "", lng: "" })).toEqual({ ok: false, error: "httpsUrl" });
    const res = await saveClinicContacts(db, tantaStaff, clinics.tanta!, { phone: "040 333 4444", whatsapp: "0100 111 2222", mapUrl: "https://maps.example/tanta", gbpUrl: "", lat: "30.7865", lng: "31.0004" });
    expect(res.ok).toBe(true);
    const [c] = await db.select().from(s.clinic).where(eq(s.clinic.id, clinics.tanta!));
    expect([c!.phoneE164, c!.whatsappE164, c!.lat]).toEqual(["+20403334444", "+201001112222", "30.786500"]);
  });
  it("hours replace by archiving (no DELETE); closures are added and archived", async () => {
    expect(await saveClinicHours(db, tantaStaff, clinics.tanta!, [{ weekday: 0, opens: "22:00", closes: "14:00" }])).toEqual({ ok: false, error: "badHours" });
    expect((await saveClinicHours(db, tantaStaff, clinics.tanta!, [{ weekday: 0, opens: "14:00", closes: "22:00" }, { weekday: 3, opens: "15:00", closes: "21:00" }])).ok).toBe(true);
    const active = await db.select().from(s.clinicHours).where(and(eq(s.clinicHours.clinicId, clinics.tanta!), isNull(s.clinicHours.archivedAt)));
    expect(active.map((h) => h.weekday).sort()).toEqual([0, 3]);
    const all = await db.select().from(s.clinicHours).where(eq(s.clinicHours.clinicId, clinics.tanta!));
    expect(all.length).toBeGreaterThan(active.length);
    expect((await addClosure(db, tantaStaff, clinics.tanta!, { date: "2026-12-25", reasonAr: "إجازة", reasonEn: "Holiday" })).ok).toBe(true);
    const [cl] = await db.select().from(s.clinicClosure).where(eq(s.clinicClosure.clinicId, clinics.tanta!));
    expect((await archiveClosure(db, tantaStaff, cl!.id)).ok).toBe(true);
    expect((await getClinicAdmin(db, tantaStaff, clinics.tanta!))!.closures).toEqual([]);
  });
});
