import { z } from "zod";
import { parseEgyptPhone } from "@/lib/validation/phone";
import { normalizeDigits } from "@/lib/format/digits";

/**
 * Global contacts and socials (plan v0.5, decision 3). They live in the `setting` table (keys
 * `contacts` and `socials`), are never hardcoded, and the owner edits them in the dashboard.
 * Every element that needs a value is hidden while it is empty: no placeholder number, no dead link.
 */

const E164 = /^\+[1-9]\d{7,14}$/;

/** Stored shape. Malformed stored values read as empty, so a bad edit hides an element instead of breaking a page. */
export const contactsSchema = z.object({
  phoneE164: z.string().regex(E164).nullable().catch(null).default(null),
  whatsappE164: z.string().regex(E164).nullable().catch(null).default(null),
});
export type Contacts = z.infer<typeof contactsSchema>;

const httpsUrl = z.url({ protocol: /^https$/ }).max(500);
export const socialSchema = z.object({ name: z.string().trim().min(1).max(40), url: httpsUrl.nullable() });
export type Social = z.infer<typeof socialSchema>;

export function readContacts(settings: Record<string, unknown>): Contacts {
  const r = contactsSchema.safeParse(settings.contacts ?? {});
  return r.success ? r.data : { phoneE164: null, whatsappE164: null };
}

/** Extra public numbers, listed after the main one. Malformed entries are dropped. */
export function readMorePhones(settings: Record<string, unknown>): string[] {
  const list = (settings.contacts as { morePhones?: unknown } | null | undefined)?.morePhones;
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string" && E164.test(x)) : [];
}

/** All configured networks, in their stored order (names are needed even before a URL exists). */
export function readSocials(settings: Record<string, unknown>): Social[] {
  const list = Array.isArray(settings.socials) ? settings.socials : [];
  return list.flatMap((x) => {
    const r = socialSchema.safeParse(x);
    if (r.success) return [r.data];
    // A malformed URL hides the link but keeps the network listed for the editor.
    const name = socialSchema.shape.name.safeParse((x as { name?: unknown })?.name);
    return name.success ? [{ name: name.data, url: null }] : [];
  });
}

/** Only the networks with a URL: what visitors and JSON-LD see. */
export const liveSocials = (settings: Record<string, unknown>) => readSocials(settings).filter((s): s is Social & { url: string } => !!s.url);

export { displayPhone, telLink, waLink } from "./links";

/* ------------------------------------------------------------------ editor input (Phase 6 screen) */

/**
 * Egyptian landline (clinic "Call" numbers): area code + subscriber = 9 national digits that do not
 * start with 1, for example 02 2345 6789 → +20223456789.
 */
function egyptLandline(raw: string): string | null {
  let d = normalizeDigits(raw).replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("20") && d.length === 11) d = d.slice(2);
  if (d.startsWith("0")) d = d.slice(1);
  return d.length === 9 && !d.startsWith("1") ? `+20${d}` : null;
}

/**
 * A number as the owner types it: empty clears it; Egyptian numbers in any common format are
 * normalized like patient numbers (decision 1); other international numbers must be written with +.
 */
export const contactNumberInput = z
  .string()
  .max(40)
  .transform((v, ctx) => {
    const raw = v.trim();
    if (!raw) return null;
    const eg = parseEgyptPhone(raw);
    if (eg.ok) return eg.e164;
    const landline = egyptLandline(raw);
    if (landline) return landline;
    const intl = raw.startsWith("+") ? `+${raw.replace(/\D/g, "")}` : "";
    if (intl && E164.test(intl) && !intl.startsWith("+20")) return intl;
    ctx.addIssue({ code: "custom", message: eg.reason === "too_long" ? "phoneLong" : "phoneShort" });
    return z.NEVER;
  });

export const contactsInputSchema = z
  .object({
    phone: contactNumberInput,
    whatsapp: contactNumberInput,
    /** One number per line (or comma separated). Left out: the stored list is kept. */
    morePhones: z.string().max(400).transform((v, ctx) => v.split(/[\n,،]/).map((x) => x.trim()).filter(Boolean).flatMap((x) => {
      const r = contactNumberInput.safeParse(x);
      if (r.success) return r.data ? [r.data] : [];
      ctx.addIssue({ code: "custom", message: r.error.issues[0]!.message });
      return [];
    })).optional(),
    socials: z.array(z.object({ name: z.string().trim().min(1).max(40), url: z.string().trim().max(500).transform((v, ctx) => {
      if (!v) return null;
      const r = httpsUrl.safeParse(v);
      if (!r.success) { ctx.addIssue({ code: "custom", message: "socialUrl" }); return z.NEVER; }
      return r.data;
    }) })).max(12),
  })
  .strict();
export type ContactsInput = z.input<typeof contactsInputSchema>;
