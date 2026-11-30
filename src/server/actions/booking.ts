"use server";

import { db } from "@/server/db/client";
import { createBookingRequest, type BookingResult } from "@/server/booking/create";
import { limiter } from "@/server/rate-limit";
import { clientIp, piiKeys } from "@/server/request";

export type SubmitBookingResult = Exclude<BookingResult, { ok: true }> | { ok: true; ref: string } | { ok: false; error: "unavailable" };

/**
 * Booking form submission (overlay, /book page, quiz). Patient data never appears in logs; a
 * failure is reported to the visitor as "unavailable" so they can use WhatsApp or call instead.
 */
export async function submitBookingRequest(input: unknown, elapsedMs: number): Promise<SubmitBookingResult> {
  try {
    const result = await createBookingRequest(db(), input, { ip: await clientIp(), keys: piiKeys(), limiter: limiter(), elapsedMs: Number(elapsedMs) || 0 });
    return result.ok ? { ok: true, ref: result.ref } : result;
  } catch (e) {
    console.error("[booking] request failed:", e instanceof Error ? e.message.split("\n")[0] : "unknown error");
    return { ok: false, error: "unavailable" };
  }
}
