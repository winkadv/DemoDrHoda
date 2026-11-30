import { connection } from "next/server";
import { z } from "zod";
import { db } from "@/server/db/client";
import { loadClinics, loadSettings } from "@/server/queries";
import { availableDays, todayIn } from "@/lib/booking-engine";
import { limiter } from "@/server/rate-limit";
import { clientIp } from "@/server/request";

const query = z.object({ clinic: z.string().min(1).max(40) }).strict();

/** Days a clinic accepts requests for (date only, decision 7). Never cached (plan 3.2). */
export async function GET(request: Request) {
  await connection();
  // 60 requests per minute per IP (plan 10.2).
  const ipKey = `availability:${await clientIp()}`;
  if (!limiter().check(ipKey, 60, 60_000)) return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Cache-Control": "private, no-store", "Retry-After": "60" } });
  limiter().record(ipKey);
  const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  const headers = { "Cache-Control": "private, no-store" };
  if (!parsed.success) return Response.json({ error: "invalid_query", issues: parsed.error.issues.map((i) => i.path.join(".")) }, { status: 400, headers });

  const clinics = await loadClinics(db(), "en");
  const clinic = clinics.find((c) => c.key === parsed.data.clinic);
  if (!clinic) return Response.json({ error: "unknown_clinic" }, { status: 400, headers });

  const rules = ((await loadSettings(db())).booking ?? {}) as { horizonDays?: number; maxDays?: number };
  const today = todayIn(clinic.timezone);
  const days = availableDays(today, { weekdays: clinic.hours.map((h) => h.weekday), closures: clinic.closures, horizonDays: rules.horizonDays, maxDays: rules.maxDays });
  return Response.json({ clinic: clinic.key, today, days }, { headers });
}
