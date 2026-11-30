import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import * as s from "@/server/db/schema";
import { loadClinics, loadHealthConditions, loadSettings, loadTechniques, type Db } from "@/server/queries";
import { bookingRequestSchema } from "@/lib/validation/booking";
import { isBookableDay, makeBookingRef, todayIn } from "@/lib/booking-engine";
import { blindIndex, encrypt, hashIp, type KeyRing } from "@/server/crypto";
import { DAY, HOUR, type RateLimiter } from "@/server/rate-limit";

/**
 * createBookingRequest (plan Phase 4, decision 7): a request for a DATE at a clinic. Validates
 * everything again on the server, encrypts patient data, stores status `new` with its first
 * status event, and returns the reference. Nothing is ever updated or deleted here.
 */

export interface BookingContext {
  ip: string;
  keys: { ring: KeyRing; bidxKey: string };
  limiter: RateLimiter;
  now?: Date;
  /** Milliseconds between opening the form and submitting (bot check). */
  elapsedMs?: number;
  random?: (n: number) => Uint8Array;
}

/** Field errors carry ui_string keys (booking.error.*), never text. */
export type BookingResult =
  | { ok: true; ref: string; stored: boolean }
  | { ok: false; errors: Partial<Record<"clinic" | "technique" | "date" | "age" | "conds" | "consent" | "name" | "phone", string>> }
  | { ok: false; error: "rate_limited" | "invalid" };

/** Faster than a person can fill five steps: treated like the honeypot. */
export const MIN_FILL_MS = 2000;
export const LIMITS = { perIpHour: 5, perPhoneDay: 3 } as const;
const REF_ATTEMPTS = 5;

const FIELD: Record<string, keyof Extract<BookingResult, { errors: unknown }>["errors"]> = {
  clinic: "clinic", technique: "technique", date: "date", age: "age", conditions: "conds", consent: "consent", name: "name", phone: "phone",
};
const MESSAGE: Record<string, string> = { phoneShort: "booking.error.phoneShort", phoneLong: "booking.error.phoneLong", conds: "booking.error.conds" };

export async function createBookingRequest(db: Db, raw: unknown, ctx: BookingContext): Promise<BookingResult> {
  const now = ctx.now ?? new Date();
  const random = ctx.random ?? ((n: number) => new Uint8Array(randomBytes(n)));
  const input = (raw ?? {}) as Record<string, unknown>;

  // Bots: a filled honeypot or an impossibly fast submission gets a believable answer and nothing is stored.
  const website = typeof input.website === "string" ? input.website : "";
  if (website.trim() || (ctx.elapsedMs !== undefined && ctx.elapsedMs < MIN_FILL_MS)) {
    return { ok: true, ref: makeBookingRef(String(input.clinic ?? "xx"), random), stored: false };
  }

  const parsed = bookingRequestSchema.safeParse({ ...input, website: "" });
  if (!parsed.success) {
    const errors: Extract<BookingResult, { errors: unknown }>["errors"] = {};
    for (const issue of parsed.error.issues) {
      const field = FIELD[String(issue.path[0] ?? issue.message)] ?? FIELD[issue.message];
      if (field && !errors[field]) errors[field] = MESSAGE[issue.message] ?? `booking.error.${field}`;
    }
    return Object.keys(errors).length ? { ok: false, errors } : { ok: false, error: "invalid" };
  }
  const v = parsed.data;

  const [clinics, techniques, conditions, settings] = await Promise.all([loadClinics(db, v.locale), loadTechniques(db, v.locale), loadHealthConditions(db), loadSettings(db)]);
  const rules = (settings.booking ?? {}) as { horizonDays?: number; minAge?: number; maxAge?: number; consentVersion?: string };
  const errors: Extract<BookingResult, { errors: unknown }>["errors"] = {};

  const clinic = clinics.find((c) => c.key === v.clinic);
  if (!clinic) errors.clinic = "booking.error.clinic";
  if (v.technique !== "advise" && !techniques.some((t) => t.key === v.technique)) errors.technique = "booking.error.technique";
  const known = new Map(conditions.map((c) => [c.key, c]));
  const exclusive = v.conditions.some((k) => known.get(k)?.isExclusive);
  if (v.conditions.some((k) => !known.has(k)) || (exclusive && v.conditions.length > 1) || new Set(v.conditions).size !== v.conditions.length) errors.conds = "booking.error.conds";
  if (v.age < (rules.minAge ?? 16) || v.age > (rules.maxAge ?? 90)) errors.age = "booking.error.age";
  if (clinic) {
    const today = todayIn(clinic.timezone, now);
    const ok = isBookableDay(v.date, today, { weekdays: clinic.hours.map((h) => h.weekday), closures: clinic.closures.map(String), horizonDays: rules.horizonDays });
    if (!ok) errors.date = "booking.error.date";
  }
  if (Object.keys(errors).length || !clinic) return { ok: false, errors };

  const phoneBidx = blindIndex(v.phone, ctx.keys.bidxKey);
  const ipKey = `booking:ip:${hashIp(ctx.ip, ctx.keys.bidxKey)}`;
  const phoneKey = `booking:phone:${phoneBidx}`;
  const t = now.getTime();
  if (!ctx.limiter.check(ipKey, LIMITS.perIpHour, HOUR, t) || !ctx.limiter.check(phoneKey, LIMITS.perPhoneDay, DAY, t)) return { ok: false, error: "rate_limited" };

  const ring = ctx.keys.ring;
  const row = {
    clinicId: clinic.id,
    techniqueKey: v.technique,
    requestedDate: v.date,
    locale: v.locale,
    status: "new" as const,
    nameEnc: encrypt(v.name, ring),
    phoneEnc: encrypt(v.phone, ring),
    ageEnc: encrypt(String(v.age), ring),
    conditionsEnc: encrypt(JSON.stringify(v.conditions), ring),
    phoneBidx,
    consentAt: now,
    consentVersion: rules.consentVersion ?? "unversioned",
    source: v.source,
    ipHash: hashIp(ctx.ip, ctx.keys.bidxKey),
  };

  for (let attempt = 1; ; attempt++) {
    const ref = makeBookingRef(clinic.key, random);
    try {
      await db.transaction(async (tx) => {
        const [created] = await tx.insert(s.bookingRequest).values({ ...row, ref }).returning({ id: s.bookingRequest.id });
        await tx.insert(s.bookingStatusEvent).values({ bookingId: created!.id, fromStatus: null, toStatus: "new", actorId: null });
      });
      ctx.limiter.record(ipKey, t);
      ctx.limiter.record(phoneKey, t);
      return { ok: true, ref, stored: true };
    } catch (e) {
      // A reference collision (unique index on ref) is retried with a new code.
      const pg = (e as { cause?: { code?: string; constraint?: string }; code?: string; constraint?: string });
      const code = pg.code ?? pg.cause?.code;
      const constraint = pg.constraint ?? pg.cause?.constraint ?? "";
      if (code === "23505" && constraint.includes("ref") && attempt < REF_ATTEMPTS) continue;
      throw e;
    }
  }
}

/** For tests and the admin: the stored row by reference (still encrypted). */
export async function findBookingByRef(db: Db, ref: string) {
  const [row] = await db.select().from(s.bookingRequest).where(and(eq(s.bookingRequest.ref, ref), isNull(s.bookingRequest.archivedAt)));
  return row ?? null;
}
