import { z } from "zod";
import { normalizeDigits } from "@/lib/format/digits";
import { parseEgyptPhone } from "./phone";

/** Normalizes to E.164 or returns null (see parseEgyptPhone for the accepted forms). */
export function normalizePhone(input: string): string | null {
  const r = parseEgyptPhone(input);
  return r.ok ? r.e164 : null;
}

/** Any common Egyptian format → E.164; issues carry the message keys phoneShort / phoneLong (decision 1). */
export const egyptPhone = z.string().max(40).transform((v, ctx) => {
  const r = parseEgyptPhone(v);
  if (!r.ok) { ctx.addIssue({ code: "custom", message: r.reason === "too_short" ? "phoneShort" : "phoneLong" }); return z.NEVER; }
  return r.e164;
});

/** Message keys map to ui_string rows (booking.error.*), never to hardcoded text. */
export const bookingRequestSchema = z
  .object({
    clinic: z.string().min(1, "clinic").max(40),
    technique: z.string().min(1, "technique").max(40),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date"),
    age: z
      .string()
      .transform((v) => Number(normalizeDigits(v).replace(/\D/g, "")))
      .pipe(z.number().int().min(16, "age").max(90, "age")),
    conditions: z.array(z.string().max(30)).min(1, "conds").max(10),
    consent: z.literal(true, { error: "consent" }),
    name: z.string().transform((v) => v.trim()).pipe(z.string().min(3, "name").max(120, "name")),
    phone: egyptPhone,
    locale: z.enum(["ar", "en"]),
    source: z.enum(["overlay", "book_page", "quiz"]).default("overlay"),
    /** Honeypot: must stay empty. */
    website: z.string().max(0).optional().default(""),
  })
  .strict()
  .refine((v) => !(v.conditions.includes("none") && v.conditions.length > 1), { message: "conds", path: ["conditions"] });

export type BookingRequestInput = z.input<typeof bookingRequestSchema>;
export type BookingRequest = z.output<typeof bookingRequestSchema>;

/** "Leave your number" (plan v0.6, decision 3): the phone is the only personal field. */
export const phoneLeadSchema = z
  .object({
    phone: egyptPhone,
    locale: z.enum(["ar", "en"]),
    /** The page the visitor was on, for staff context. Paths only. */
    pagePath: z.string().max(200).regex(/^\/(ar|en)(\/[\w\-./%]*)?$/).optional(),
    /** Honeypot: must stay empty. */
    website: z.string().max(0).optional().default(""),
  })
  .strict();
