/**
 * Applies the clinic's real contacts, addresses and social links (reference/clinic-contacts.json), and
 * corrects the mall name (CMS -> CMC). Preview by default; pass --apply to write.
 * It overwrites contact edits made in the dashboard, so run it once per database.
 */
import fs from "node:fs";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as s from "../../src/server/db/schema";
import { saveContacts } from "../../src/server/settings/contacts";
import { contactNumberInput } from "../../src/lib/content/settings";

type Data = {
  phone: string; whatsapp: string; morePhones: string[]; socials: Record<string, string>;
  clinics: Record<string, { phone: string | null; mapQuery: string; address: { ar: string; en: string } }>;
};
const data = JSON.parse(fs.readFileSync(new URL("../../reference/clinic-contacts.json", import.meta.url), "utf8")) as Data;
if (!process.env.DATABASE_URL) throw Error("DATABASE_URL required");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema: s });
const apply = process.argv.includes("--apply");
const preview = new Error("preview");
const now = new Date();
const OLD_SLUG = "cairo-cms-mall";
const NEW_SLUG = "cairo-cmc-mall";
const changes: Record<string, unknown>[] = [{ type: "settings" }, { type: "redirects" }];

try {
  await db.transaction(async (tx) => {
    const names = [...new Set(["Instagram", "Facebook", "TikTok", "YouTube", ...Object.keys(data.socials)])];
    const saved = await saveContacts(tx as unknown as typeof db, {
      phone: data.phone, whatsapp: data.whatsapp, morePhones: data.morePhones.join("\n"),
      socials: names.map((name) => ({ name, url: data.socials[name] ?? "" })),
    });
    if (!saved.ok) throw Error(JSON.stringify(saved.errors));
    console.log("contacts:", saved.contacts, saved.socials);

    // Mall name in every translated text that mentions it.
    const fix = (col: unknown) => sql`replace(replace(${col}, 'CMS', 'CMC'), 'سي إم إس', 'سي إم سي')`;
    const ct = s.clinicTranslation;
    await tx.update(ct).set({ name: fix(ct.name), subLabel: fix(ct.subLabel), description: fix(ct.description), metaTitle: fix(ct.metaTitle), metaDescription: fix(ct.metaDescription) });
    const pt = s.pageTranslation;
    await tx.update(pt).set({ metaDescription: fix(pt.metaDescription) }).where(sql`${pt.metaDescription} ~ 'CMS|سي إم إس'`);
    const ft = s.faqTranslation;
    await tx.update(ft).set({ shortAnswer: fix(ft.shortAnswer) }).where(sql`${ft.shortAnswer} ~ 'CMS|سي إم إس'`);
    await tx.update(s.setting).set({ value: sql`replace(replace(${s.setting.value}::text, 'CMS', 'CMC'), 'سي إم إس', 'سي إم سي')::jsonb` }).where(eq(s.setting.key, "booking.copy"));

    for (const [key, c] of Object.entries(data.clinics)) {
      const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.mapQuery)}`;
      const [clinic] = await tx.update(s.clinic).set({ phoneE164: contactNumberInput.parse(c.phone ?? ""), mapQuery: c.mapQuery, mapUrl }).where(eq(s.clinic.key, key)).returning();
      if (!clinic) throw Error(`Clinic "${key}" not found`);
      const slugs: Record<string, string> = {};
      for (const locale of ["ar", "en"] as const) {
        const where = and(eq(ct.clinicId, clinic.id), eq(ct.locale, locale));
        const [row] = await tx.select().from(ct).where(where);
        if (!row) throw Error(`Clinic "${key}" has no ${locale} translation`);
        const slug = row.slug === OLD_SLUG ? NEW_SLUG : row.slug;
        if (slug !== row.slug) await tx.insert(s.redirect).values({ fromPath: `/${locale}/clinics/${row.slug}`, toPath: `/${locale}/clinics/${slug}` }).onConflictDoNothing();
        await tx.update(ct).set({ address: c.address[locale], slug, contentUpdatedAt: now }).where(where);
        slugs[locale] = slug;
      }
      console.log(`clinic ${key}:`, clinic.phoneE164 ?? "(main number)", c.address.en);
      changes.push({ type: "clinic", key, slugs });
    }
    for (const f of await tx.select({ id: s.faq.id }).from(s.faq)) changes.push({ type: "faq", id: f.id, slugs: {} });
    for (const p of await tx.select({ key: s.page.key }).from(s.page)) changes.push({ type: "section", pageKey: p.key });
    if (!apply) throw preview;
  });
  console.log("Applied.");
  const { SITE_URL, REVALIDATE_SECRET } = process.env;
  let failed = !SITE_URL || !REVALIDATE_SECRET;
  for (const change of failed ? [] : changes) {
    const ok = await fetch(`${SITE_URL}/api/revalidate`, {
      method: "POST", headers: { authorization: `Bearer ${REVALIDATE_SECRET}`, "content-type": "application/json" }, body: JSON.stringify({ change }),
    }).then((r) => r.ok, () => false);
    if (!ok) { failed = true; break; }
  }
  console.log(failed ? "Cache not refreshed; restart or redeploy the site." : "Site cache refreshed.");
} catch (e) {
  if (e !== preview) throw e;
  console.log("Preview only. Run with --apply to write.");
} finally {
  await pool.end();
}
