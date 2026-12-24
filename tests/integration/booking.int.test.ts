// Phase 4: createBookingRequest against real Postgres (plan Phase 4 testing gate).
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, count, eq } from "drizzle-orm";
import * as s from "@/server/db/schema";
import { seed } from "../../scripts/seed/seed";
import { createBookingRequest, findBookingByRef, LIMITS, type BookingContext } from "@/server/booking/create";
import { availableDays } from "@/lib/booking-engine";
import { decrypt, parseKeyRing } from "@/server/crypto";
import { RateLimiter } from "@/server/rate-limit";
import { createTestDb, type TestDb } from "./helpers";

let t: TestDb;
let appDb: ReturnType<TestDb["appDb"]>;
const ring = parseKeyRing(`k1:${randomBytes(32).toString("base64")}`);
const bidxKey = randomBytes(32).toString("hex");
// Wednesday 14 October 2026, 10:00 in Cairo.
const NOW = new Date("2026-10-14T08:00:00Z");
let tantaDays: string[] = [];

const ctx = (over: Partial<BookingContext> = {}): BookingContext => ({ ip: "203.0.113.7", keys: { ring, bidxKey }, limiter: new RateLimiter(), now: NOW, elapsedMs: 30_000, ...over });
const valid = (over: Record<string, unknown> = {}) => ({
  clinic: "tanta", technique: "less", date: tantaDays[0], age: "34", conditions: ["diabetes"], consent: true,
  name: "Mona Ahmed", phone: "0120 123 4567", locale: "en", source: "overlay", website: "", ...over,
});
const rows = async () => (await appDb.select({ n: count() }).from(s.bookingRequest))[0]!.n;

beforeAll(async () => {
  t = await createTestDb(); appDb = t.appDb();
  await seed(appDb, { log: () => {} });
  const [tanta] = await appDb.select().from(s.clinic).where(eq(s.clinic.key, "tanta"));
  const hours = await appDb.select().from(s.clinicHours).where(eq(s.clinicHours.clinicId, tanta!.id));
  tantaDays = availableDays("2026-10-14", { weekdays: hours.map((h) => h.weekday), horizonDays: 60, maxDays: 100 });
});
afterAll(async () => { await t?.drop(); });

describe("createBookingRequest", () => {
  it("stores an encrypted request with status new and one status event", async () => {
    const r = await createBookingRequest(appDb, valid(), ctx());
    expect(r).toMatchObject({ ok: true, stored: true });
    if (!r.ok) return;
    expect(r.ref).toMatch(/^HH-TA-[0-9A-HJKMNP-TV-Z]{5}$/);
    const row = (await findBookingByRef(appDb, r.ref))!;
    expect(row.status).toBe("new");
    expect(row.requestedDate).toBe(tantaDays[0]);
    expect(row.techniqueKey).toBe("less");
    // No plaintext in any encrypted column; the phone is stored normalized (E.164).
    const encrypted = [row.nameEnc, row.phoneEnc, row.ageEnc, row.conditionsEnc].join(" ");
    for (const plain of ["Mona", "Ahmed", "1201234567", "diabetes"]) expect(encrypted).not.toContain(plain);
    // "34" can occur in random ciphertext by chance, so the age is checked by format and decryption.
    expect(row.ageEnc).toMatch(/^v1:k1:/);
    expect(decrypt(row.ageEnc, ring)).toBe("34");
    expect(decrypt(row.phoneEnc, ring)).toBe("+201201234567");
    expect(decrypt(row.nameEnc, ring)).toBe("Mona Ahmed");
    expect(JSON.parse(decrypt(row.conditionsEnc, ring))).toEqual(["diabetes"]);
    expect(row.ipHash).not.toContain("203.0.113.7");
    const events = await appDb.select().from(s.bookingStatusEvent).where(eq(s.bookingStatusEvent.bookingId, row.id));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ fromStatus: null, toStatus: "new" });
  });

  it("records the source (quiz, book page)", async () => {
    const r = await createBookingRequest(appDb, valid({ source: "quiz", phone: "01001112223" }), ctx());
    expect(r.ok && (await findBookingByRef(appDb, r.ref))!.source).toBe("quiz");
  });

  it("rejects a Friday for Tanta (not a clinic day)", async () => {
    const r = await createBookingRequest(appDb, valid({ date: "2026-10-16" }), ctx());
    expect(r).toEqual({ ok: false, errors: { date: "booking.error.date" } });
  });

  it("rejects a closure date", async () => {
    const db = appDb;
    const [tanta] = await db.select().from(s.clinic).where(eq(s.clinic.key, "tanta"));
    await db.insert(s.clinicClosure).values({ clinicId: tanta!.id, date: tantaDays[1]!, reason: { en: "Holiday", ar: "إجازة" } });
    const r = await createBookingRequest(db, valid({ date: tantaDays[1] }), ctx());
    expect(r).toEqual({ ok: false, errors: { date: "booking.error.date" } });
  });

  it("rejects a date beyond the 60-day horizon, today and the past", async () => {
    const beyond = availableDays("2026-12-13", { weekdays: [0, 1, 3], maxDays: 1 })[0];
    for (const date of [beyond, "2026-10-14", "2026-10-12"]) {
      const r = await createBookingRequest(appDb, valid({ date }), ctx());
      expect(r).toEqual({ ok: false, errors: { date: "booking.error.date" } });
    }
  });

  it("rejects missing consent, unknown clinic, technique and conditions, and impossible phones", async () => {
    const db = appDb;
    expect(await createBookingRequest(db, valid({ consent: false }), ctx())).toMatchObject({ ok: false, errors: { consent: "booking.error.consent" } });
    expect(await createBookingRequest(db, valid({ clinic: "alexandria" }), ctx())).toMatchObject({ ok: false, errors: { clinic: "booking.error.clinic" } });
    expect(await createBookingRequest(db, valid({ technique: "elite-max" }), ctx())).toMatchObject({ ok: false, errors: { technique: "booking.error.technique" } });
    expect(await createBookingRequest(db, valid({ conditions: ["unknown"] }), ctx())).toMatchObject({ ok: false, errors: { conds: "booking.error.conds" } });
    expect(await createBookingRequest(db, valid({ conditions: ["none", "diabetes"] }), ctx())).toMatchObject({ ok: false, errors: { conds: "booking.error.conds" } });
    expect(await createBookingRequest(db, valid({ phone: "0120 123" }), ctx())).toMatchObject({ ok: false, errors: { phone: "booking.error.phoneShort" } });
    expect(await createBookingRequest(db, valid({ phone: "0120 123 4567 89" }), ctx())).toMatchObject({ ok: false, errors: { phone: "booking.error.phoneLong" } });
    expect(await createBookingRequest(db, valid({ age: "12" }), ctx())).toMatchObject({ ok: false, errors: { age: "booking.error.age" } });
    expect(await createBookingRequest(db, { ...valid(), extra: "x" }, ctx())).toEqual({ ok: false, error: "invalid" });
  });

  it("honeypot and impossibly fast submissions answer ok but store nothing", async () => {
    const before = await rows();
    const a = await createBookingRequest(appDb, valid({ website: "https://spam.example" }), ctx());
    const b = await createBookingRequest(appDb, valid(), ctx({ elapsedMs: 300 }));
    expect(a).toMatchObject({ ok: true, stored: false });
    expect(b).toMatchObject({ ok: true, stored: false });
    expect(await rows()).toBe(before);
  });

  it(`limits ${LIMITS.perIpHour} requests per hour per IP and ${LIMITS.perPhoneDay} per day per phone`, async () => {
    const limiter = new RateLimiter();
    for (let i = 0; i < LIMITS.perIpHour; i++) {
      expect((await createBookingRequest(appDb, valid({ phone: `0111000000${i}` }), ctx({ limiter }))).ok).toBe(true);
    }
    expect(await createBookingRequest(appDb, valid({ phone: "01110000009" }), ctx({ limiter }))).toEqual({ ok: false, error: "rate_limited" });
    // An hour later the IP may send again.
    expect((await createBookingRequest(appDb, valid({ phone: "01110000009" }), ctx({ limiter, now: new Date(NOW.getTime() + 3_600_001) }))).ok).toBe(true);

    const phoneLimiter = new RateLimiter();
    for (let i = 0; i < LIMITS.perPhoneDay; i++) {
      expect((await createBookingRequest(appDb, valid({ phone: "0155 555 5555" }), ctx({ limiter: phoneLimiter, ip: `198.51.100.${i}` }))).ok).toBe(true);
    }
    expect(await createBookingRequest(appDb, valid({ phone: "+20 155 555 5555" }), ctx({ limiter: phoneLimiter, ip: "198.51.100.99" }))).toEqual({ ok: false, error: "rate_limited" });
  });

  it("50 concurrent requests get 50 unique references", async () => {
    const results = await Promise.all(Array.from({ length: 50 }, (_, i) => createBookingRequest(appDb, valid({ phone: `012${String(i).padStart(8, "0")}` }), ctx())));
    const refs = results.map((r) => (r.ok ? r.ref : ""));
    expect(refs.every(Boolean)).toBe(true);
    expect(new Set(refs).size).toBe(50);
  });

  it("retries with a new code when a reference already exists", async () => {
    const fixed = new Uint8Array([1, 2, 3, 4, 5]);
    const first = await createBookingRequest(appDb, valid({ phone: "01099990001" }), ctx({ random: () => fixed }));
    let calls = 0;
    const collideOnce = (n: number) => (calls++ === 0 ? fixed : new Uint8Array(randomBytes(n)));
    const second = await createBookingRequest(appDb, valid({ phone: "01099990002" }), ctx({ random: collideOnce }));
    expect(first.ok && second.ok && first.ref !== second.ref).toBe(true);
    expect(calls).toBe(2);
  });

  it("the app role cannot delete requests or rewrite their history (plan 10.1)", async () => {
    const [row] = await appDb.select().from(s.bookingRequest).limit(1);
    await expect(t.query(t.appUrl, "DELETE FROM booking_request WHERE id = $1", [row!.id])).rejects.toThrow(/permission denied/);
    await expect(t.query(t.appUrl, "UPDATE booking_status_event SET to_status = 'cancelled' WHERE booking_id = $1", [row!.id])).rejects.toThrow(/permission denied|append-only/);
    const still = await appDb.select().from(s.bookingRequest).where(and(eq(s.bookingRequest.id, row!.id)));
    expect(still).toHaveLength(1);
  });
});
