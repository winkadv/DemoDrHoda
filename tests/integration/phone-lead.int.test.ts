// v0.6 "leave your number": createPhoneLead against real Postgres (decision 3 testing gate).
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { count, eq } from "drizzle-orm";
import * as s from "@/server/db/schema";
import { seed } from "../../scripts/seed/seed";
import { createPhoneLead, LIMITS, type LeadContext } from "@/server/leads/create";
import { blindIndex, decrypt, parseKeyRing } from "@/server/crypto";
import { RateLimiter } from "@/server/rate-limit";
import { createTestDb, type TestDb } from "./helpers";

let t: TestDb;
let db: ReturnType<TestDb["appDb"]>;
const ring = parseKeyRing(`k1:${randomBytes(32).toString("base64")}`);
const bidxKey = randomBytes(32).toString("hex");
const ctx = (over: Partial<LeadContext> = {}): LeadContext => ({ ip: "203.0.113.20", keys: { ring, bidxKey }, limiter: new RateLimiter(), elapsedMs: 8000, ...over });
const leads = async () => (await db.select({ n: count() }).from(s.phoneLead))[0]!.n;
const byPhone = async (e164: string) => db.select().from(s.phoneLead).where(eq(s.phoneLead.phoneBidx, blindIndex(e164, bidxKey)));

beforeAll(async () => { t = await createTestDb(); db = t.appDb(); await seed(db, { log: () => {} }); });
afterAll(async () => { await t?.drop(); });

describe("createPhoneLead", () => {
  it("stores the number encrypted with status new and one status event", async () => {
    expect(await createPhoneLead(db, { phone: "0120 123 4567", locale: "ar", pagePath: "/ar/journal" }, ctx())).toEqual({ ok: true, stored: true });
    const [row] = await byPhone("+201201234567");
    expect(row).toBeDefined();
    expect(row!.status).toBe("new");
    expect(row!.locale).toBe("ar");
    expect(row!.pagePath).toBe("/ar/journal");
    expect(row!.consentVersion).toBe("2026-10-13");
    expect(row!.phoneEnc).not.toContain("1201234567");
    expect(decrypt(row!.phoneEnc, ring)).toBe("+201201234567");
    expect(row!.ipHash).not.toContain("203.0.113.20");
    const events = await db.select().from(s.phoneLeadStatusEvent).where(eq(s.phoneLeadStatusEvent.leadId, row!.id));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ fromStatus: null, toStatus: "new" });
  });

  it("accepts every common Egyptian format and stores one E.164 number", async () => {
    const formats = ["01001112201", "0100 111 2202", "+20 100 111 2203", "00201001112204", "201001112205", "1001112206", "(0100) 111-2207", "٠١٠٠١١١٢٢٠٨", "۰۱۰۰۱۱۱۲۲۰۹", "+20 0100 111 2210", "0100.111.2211", "0100-111-2212"];
    for (const [i, phone] of formats.entries()) {
      expect(await createPhoneLead(db, { phone, locale: "en" }, ctx()), phone).toEqual({ ok: true, stored: true });
      const expected = `+2010011122${String(i + 1).padStart(2, "0")}`;
      const [row] = await byPhone(expected);
      expect(decrypt(row!.phoneEnc, ring), phone).toBe(expected);
    }
  });

  it("answers too-short and too-long numbers with the friendly message keys and stores nothing", async () => {
    const before = await leads();
    expect(await createPhoneLead(db, { phone: "0100 111", locale: "en" }, ctx())).toEqual({ ok: false, error: "phoneShort" });
    expect(await createPhoneLead(db, { phone: "0100 111 2222 333", locale: "ar" }, ctx())).toEqual({ ok: false, error: "phoneLong" });
    expect(await createPhoneLead(db, { phone: "01001112222", locale: "en", email: "x@y.z" }, ctx())).toEqual({ ok: false, error: "invalid" });
    expect(await leads()).toBe(before);
  });

  it("honeypot and too-fast submissions answer ok but store nothing", async () => {
    const before = await leads();
    expect(await createPhoneLead(db, { phone: "01001119999", locale: "en", website: "http://spam" }, ctx())).toEqual({ ok: true, stored: false });
    expect(await createPhoneLead(db, { phone: "01001119998", locale: "en" }, ctx({ elapsedMs: 200 }))).toEqual({ ok: true, stored: false });
    expect(await leads()).toBe(before);
  });

  it(`limits ${LIMITS.perIpHour} per hour per IP and ${LIMITS.perPhoneDay} per day per number`, async () => {
    const ipLimiter = new RateLimiter();
    for (let i = 0; i < LIMITS.perIpHour; i++) expect((await createPhoneLead(db, { phone: `0111222000${i}`, locale: "en" }, ctx({ limiter: ipLimiter }))).ok).toBe(true);
    expect(await createPhoneLead(db, { phone: "01112220009", locale: "en" }, ctx({ limiter: ipLimiter }))).toEqual({ ok: false, error: "rate_limited" });

    const phoneLimiter = new RateLimiter();
    for (let i = 0; i < LIMITS.perPhoneDay; i++) expect((await createPhoneLead(db, { phone: "0155 444 3333", locale: "en" }, ctx({ limiter: phoneLimiter, ip: `198.51.100.${i}` }))).ok).toBe(true);
    expect(await createPhoneLead(db, { phone: "+20 155 444 3333", locale: "en" }, ctx({ limiter: phoneLimiter, ip: "198.51.100.77" }))).toEqual({ ok: false, error: "rate_limited" });
  });

  it("50 concurrent submissions are all stored", async () => {
    const before = await leads();
    const results = await Promise.all(Array.from({ length: 50 }, (_, i) => createPhoneLead(db, { phone: `0122${String(i).padStart(7, "0")}`, locale: i % 2 ? "ar" : "en" }, ctx())));
    expect(results.every((r) => r.ok && r.stored)).toBe(true);
    expect(await leads()).toBe(before + 50);
    const events = (await db.select({ n: count() }).from(s.phoneLeadStatusEvent))[0]!.n;
    expect(events).toBe(await leads());
  });

  it("the app role cannot delete leads or change their history (plan 10.1)", async () => {
    const [row] = await db.select().from(s.phoneLead).limit(1);
    await expect(t.query(t.appUrl, "DELETE FROM phone_lead WHERE id = $1", [row!.id])).rejects.toThrow(/permission denied/);
    await expect(t.query(t.appUrl, "TRUNCATE phone_lead CASCADE")).rejects.toThrow(/permission denied|must be owner/);
    await expect(t.query(t.appUrl, "DELETE FROM phone_lead_status_event WHERE lead_id = $1", [row!.id])).rejects.toThrow(/permission denied/);
    await expect(t.query(t.appUrl, "UPDATE phone_lead_status_event SET to_status = 'contacted' WHERE lead_id = $1", [row!.id])).rejects.toThrow(/permission denied/);
    // Even the table owner cannot rewrite the history (trigger).
    await expect(t.query(t.migratorUrl, "UPDATE phone_lead_status_event SET to_status = 'contacted' WHERE lead_id = $1", [row!.id])).rejects.toThrow(/append-only/);
    expect(await db.select().from(s.phoneLead).where(eq(s.phoneLead.id, row!.id))).toHaveLength(1);
  });
});
