import * as s from "@/server/db/schema";
import { loadSettings, type Db } from "@/server/queries";
import { phoneLeadSchema } from "@/lib/validation/booking";
import { blindIndex, encrypt, hashIp, type KeyRing } from "@/server/crypto";
import { DAY, HOUR, type RateLimiter } from "@/server/rate-limit";

/**
 * createPhoneLead (plan v0.6, decision 3): "leave your number". The visitor gives only a phone
 * number; it is stored encrypted with status `new` and its first status event, and staff decide
 * to call or WhatsApp. Same protections as booking requests. Nothing is updated or deleted here.
 */
export interface LeadContext {
  ip: string;
  keys: { ring: KeyRing; bidxKey: string };
  limiter: RateLimiter;
  now?: Date;
  /** Milliseconds between the page being shown and the submission (bot check). */
  elapsedMs?: number;
}

/** Errors carry ui_string keys (lead.*, booking.error.*), never text. */
export type LeadResult =
  | { ok: true; stored: boolean }
  | { ok: false; error: "phoneShort" | "phoneLong" | "rate_limited" | "invalid" };

/** Faster than a person can type a number: treated like the honeypot. */
export const MIN_FILL_MS = 1500;
export const LIMITS = { perIpHour: 5, perPhoneDay: 3 } as const;

export async function createPhoneLead(db: Db, raw: unknown, ctx: LeadContext): Promise<LeadResult> {
  const input = (raw ?? {}) as Record<string, unknown>;
  const website = typeof input.website === "string" ? input.website : "";
  if (website.trim() || (ctx.elapsedMs !== undefined && ctx.elapsedMs < MIN_FILL_MS)) return { ok: true, stored: false };

  const parsed = phoneLeadSchema.safeParse({ ...input, website: "" });
  if (!parsed.success) {
    const phoneIssue = parsed.error.issues.find((i) => i.path[0] === "phone")?.message;
    return { ok: false, error: phoneIssue === "phoneShort" || phoneIssue === "phoneLong" ? phoneIssue : "invalid" };
  }
  const v = parsed.data;
  const now = ctx.now ?? new Date();
  const t = now.getTime();
  const phoneBidx = blindIndex(v.phone, ctx.keys.bidxKey);
  const ipHash = hashIp(ctx.ip, ctx.keys.bidxKey);
  const ipKey = `lead:ip:${ipHash}`;
  const phoneKey = `lead:phone:${phoneBidx}`;
  if (!ctx.limiter.check(ipKey, LIMITS.perIpHour, HOUR, t) || !ctx.limiter.check(phoneKey, LIMITS.perPhoneDay, DAY, t)) return { ok: false, error: "rate_limited" };

  const settings = await loadSettings(db);
  const consentVersion = (settings.leads as { consentVersion?: string } | undefined)?.consentVersion ?? "unversioned";
  await db.transaction(async (tx) => {
    const [lead] = await tx.insert(s.phoneLead).values({
      phoneEnc: encrypt(v.phone, ctx.keys.ring), phoneBidx, locale: v.locale, status: "new", source: "footer",
      pagePath: v.pagePath ?? null, consentAt: now, consentVersion, ipHash,
    }).returning({ id: s.phoneLead.id });
    await tx.insert(s.phoneLeadStatusEvent).values({ leadId: lead!.id, fromStatus: null, toStatus: "new", actorId: null });
  });
  ctx.limiter.record(ipKey, t);
  ctx.limiter.record(phoneKey, t);
  return { ok: true, stored: true };
}
