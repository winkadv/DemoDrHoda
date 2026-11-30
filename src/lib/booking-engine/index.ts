/**
 * Booking request engine (plan 1.6, decision 7): a request for a DATE only.
 * Pure functions; dates are ISO "YYYY-MM-DD" strings in the clinic's timezone (Africa/Cairo).
 */

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface DayRules {
  /** Weekdays the clinic receives patients (0 = Sunday ... 6 = Saturday). */
  weekdays: readonly number[];
  /** ISO dates the clinic is closed. */
  closures?: readonly string[];
  /** How far ahead requests may go (reference: 60 days). */
  horizonDays?: number;
  /** How many days are offered (reference: 10). */
  maxDays?: number;
}

const pad = (n: number) => String(n).padStart(2, "0");
const toIso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const fromIso = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
};

/** Today's date in a timezone, as ISO (the server must not depend on its own timezone). */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return parts; // en-CA formats as YYYY-MM-DD
}

/**
 * Days offered for a request, starting tomorrow (same rule as the reference's days()):
 * up to maxDays dates on the clinic's weekdays within the next horizonDays, minus closures.
 */
export function availableDays(today: string, rules: DayRules): string[] {
  const { weekdays, closures = [], horizonDays = 60, maxDays = 10 } = rules;
  const closed = new Set(closures);
  const out: string[] = [];
  const d = fromIso(today);
  for (let i = 1; i <= horizonDays && out.length < maxDays; i++) {
    d.setUTCDate(d.getUTCDate() + 1);
    const iso = toIso(d);
    if (weekdays.includes(d.getUTCDay()) && !closed.has(iso)) out.push(iso);
  }
  return out;
}

/** True when `date` is one of the offered days (server-side check of a submitted request). */
export function isBookableDay(date: string, today: string, rules: DayRules): boolean {
  return availableDays(today, { ...rules, maxDays: Number.MAX_SAFE_INTEGER }).includes(date);
}

/** Crockford base32 without I, L, O, U. */
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** Reference like HH-TA-7K3Q9 (deferred decision D-4). Uniqueness is enforced by the database. */
export function makeBookingRef(clinicKey: string, random: (n: number) => Uint8Array): string {
  const bytes = random(5);
  const code = [...bytes].map((b) => CROCKFORD[b % 32]).join("");
  return `HH-${clinicKey.slice(0, 2).toUpperCase()}-${code}`;
}

/** Replaces {name} placeholders. */
export const interpolate = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));

const icsEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

/**
 * All-day TENTATIVE calendar entry for a date-only request (plan 1.6). A date-only event has no
 * timezone, which also fixes the reference's local-timezone bug (T7).
 */
export function makeIcs(input: { ref: string; date: string; summary: string; location: string; description?: string; stamp: Date }): string {
  const day = input.date.replaceAll("-", "");
  const next = toIso(new Date(fromIso(input.date).getTime() + 86_400_000)).replaceAll("-", "");
  const stamp = input.stamp.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Dr. Hoda Hatem//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${input.ref}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day}`,
    `DTEND;VALUE=DATE:${next}`,
    "STATUS:TENTATIVE",
    `SUMMARY:${icsEscape(input.summary)}`,
    `LOCATION:${icsEscape(input.location)}`,
    // Reference and contact number (only when one is configured, plan v0.5).
    ...(input.description ? [`DESCRIPTION:${icsEscape(input.description)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
