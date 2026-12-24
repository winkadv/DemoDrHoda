import { eq } from "drizzle-orm";
import * as s from "@/server/db/schema";
import { loadSettings, type Db } from "@/server/queries";
import { can, type Principal } from "@/server/rbac/principal";
import { readContacts, readMorePhones, readSocials } from "@/lib/content/settings";
import { readTemplates, type WaTemplates } from "@/lib/whatsapp";
import { audit } from "@/server/auth/accounts";
import { saveContacts } from "@/server/settings/contacts";

/** Global contacts, socials (v0.5 decision 3) and staff WhatsApp templates (v0.6 decision 2). */
export async function settingsForm(db: Db) {
  const all = await loadSettings(db);
  return { contacts: readContacts(all), morePhones: readMorePhones(all), socials: readSocials(all), templates: readTemplates(all["whatsapp.templates"]) };
}

export async function saveContactSettings(db: Db, p: Principal, input: Parameters<typeof saveContacts>[1]) {
  if (!can(p, "settings.edit")) return { ok: false as const, errors: { _: "notFound" } };
  const res = await saveContacts(db, input);
  if (res.ok) await audit(db, { actorId: p.userId, action: "settings.contacts", entityType: "setting", entityId: "contacts" });
  return res;
}

export async function saveTemplates(db: Db, p: Principal, input: WaTemplates): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!can(p, "settings.edit")) return { ok: false, error: "notFound" };
  const clean = (v: string) => String(v ?? "").replace(/\r\n/g, "\n").trim().slice(0, 1000);
  const value: WaTemplates = { booking: { ar: clean(input.booking.ar), en: clean(input.booking.en) }, lead: { ar: clean(input.lead.ar), en: clean(input.lead.en) } };
  if (!value.booking.ar || !value.booking.en || !value.lead.ar || !value.lead.en) return { ok: false, error: "emptyTemplate" };
  const updated = await db.update(s.setting).set({ value }).where(eq(s.setting.key, "whatsapp.templates")).returning({ key: s.setting.key });
  if (!updated.length) await db.insert(s.setting).values({ key: "whatsapp.templates", value });
  await audit(db, { actorId: p.userId, action: "settings.whatsapp_templates", entityType: "setting", entityId: "whatsapp.templates" });
  return { ok: true };
}
