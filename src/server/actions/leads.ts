"use server";

import { db } from "@/server/db/client";
import { createPhoneLead, type LeadResult } from "@/server/leads/create";
import { limiter } from "@/server/rate-limit";
import { clientIp, piiKeys } from "@/server/request";

/** Footer "leave your number" form (plan v0.6). The number never appears in logs. */
export async function submitPhoneLead(input: unknown, elapsedMs: number): Promise<LeadResult | { ok: false; error: "unavailable" }> {
  try {
    return await createPhoneLead(db(), input, { ip: await clientIp(), keys: piiKeys(), limiter: limiter(), elapsedMs: Number(elapsedMs) || 0 });
  } catch (e) {
    console.error("[lead] failed:", e instanceof Error ? e.message.split("\n")[0] : "unknown error");
    return { ok: false, error: "unavailable" };
  }
}
