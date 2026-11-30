import { normalizeDigits } from "@/lib/format/digits";

/**
 * Egyptian mobile numbers, as clients actually type them (plan v0.4, decision 1):
 * 0120..., 120..., 20120..., +20 120..., 0020120..., 20 0120..., with spaces, dashes, dots,
 * parentheses, Arabic-Indic or Persian digits. Everything normalizes to E.164: +20 followed by the
 * 10-digit national number (for example +201201234567).
 *
 * The number is only rejected when the digits cannot be a phone number: too short or too long
 * after normalization. Known mobile prefixes (10, 11, 12, 15) are reported but never block.
 */

export type PhoneResult =
  | { ok: true; e164: string; national: string; knownMobilePrefix: boolean }
  | { ok: false; reason: "too_short" | "too_long" };

const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";
const MOBILE_PREFIXES = ["10", "11", "12", "15"];
/** Egyptian national significant number length for mobiles. */
const NATIONAL_LENGTH = 10;

export function parseEgyptPhone(input: string): PhoneResult {
  const ascii = normalizeDigits(input).replace(/[۰-۹]/g, (d) => String(PERSIAN.indexOf(d)));
  let digits = ascii.replace(/\D/g, "");

  // International prefixes: 00 20 ... or +20 ... (the + is already stripped).
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("20") && digits.length >= NATIONAL_LENGTH + 2) digits = digits.slice(2);
  // Trunk zero (0 1X XXXX XXXX, also after a country code as in +20 010...). A national number
  // never starts with 0, so it is always removed before the length is judged.
  if (digits.startsWith("0")) digits = digits.slice(1);

  if (digits.length < NATIONAL_LENGTH) return { ok: false, reason: "too_short" };
  if (digits.length > NATIONAL_LENGTH) return { ok: false, reason: "too_long" };
  return { ok: true, e164: `+20${digits}`, national: `0${digits}`, knownMobilePrefix: MOBILE_PREFIXES.includes(digits.slice(0, 2)) };
}
