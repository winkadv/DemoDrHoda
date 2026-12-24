import { eq, sql } from "drizzle-orm";
import * as s from "@/server/db/schema";
import type { Db } from "@/server/queries";
import { contactsInputSchema, type ContactsInput } from "@/lib/content/settings";
import { invalidationFor, type Invalidation } from "@/server/revalidate/graph";

export type SaveContactsResult =
  | { ok: true; contacts: { phoneE164: string | null; whatsappE164: string | null }; socials: { name: string; url: string | null }[]; invalidation: Invalidation }
  | { ok: false; errors: Record<string, string> };

/**
 * Saves the global contacts and socials (plan v0.5, decision 3). Used by the Phase 6 "Global
 * contacts and socials" screen, which adds authorization (`contacts.edit_global`), the audit entry
 * and `revalidateTag` for the returned invalidation. Rows are updated in place, never deleted.
 */
export async function saveContacts(db: Db, input: ContactsInput): Promise<SaveContactsResult> {
  const parsed = contactsInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message])) };
  }
  const contacts = { phoneE164: parsed.data.phone, whatsappE164: parsed.data.whatsapp };
  const more = parsed.data.morePhones;
  const socials = parsed.data.socials;
  await db.transaction(async (tx) => {
    for (const [key, value] of [["contacts", more ? { ...contacts, morePhones: more } : contacts], ["socials", socials]] as const) {
      // Contacts are merged so a caller that does not send morePhones keeps the stored list.
      const next = key === "contacts" ? sql`${s.setting.value} || ${JSON.stringify(value)}::jsonb` : value;
      const updated = await tx.update(s.setting).set({ value: next }).where(eq(s.setting.key, key)).returning({ key: s.setting.key });
      if (!updated.length) await tx.insert(s.setting).values({ key, value });
    }
  });
  return { ok: true, contacts, socials, invalidation: invalidationFor({ type: "settings" }) };
}
