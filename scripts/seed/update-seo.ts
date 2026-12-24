/** Applies search titles and meta descriptions (seo-content.ts). Preview by default; pass --apply to write. */
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as s from "../../src/server/db/schema";
import { seoClinics, seoPages } from "./seo-content";

if (!process.env.DATABASE_URL) throw Error("DATABASE_URL required");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema: s });
const apply = process.argv.includes("--apply");
const now = new Date();

/** Best effort: refresh the running site's cache for the changed pages (needs SITE_URL and REVALIDATE_SECRET). */
async function revalidate(keys: string[]) {
  const changes = [...keys.map((pageKey) => ({ type: "section", pageKey })), ...clinics.map((c) => ({ type: "clinic", ...c }))];
  const { SITE_URL, REVALIDATE_SECRET } = process.env;
  if (!SITE_URL || !REVALIDATE_SECRET) return console.log("Set SITE_URL and REVALIDATE_SECRET to refresh the site cache.");
  for (const change of changes) {
    const res = await fetch(`${SITE_URL}/api/revalidate`, {
      method: "POST", headers: { authorization: `Bearer ${REVALIDATE_SECRET}`, "content-type": "application/json" },
      body: JSON.stringify({ change }),
    }).catch((e: Error) => ({ ok: false, status: e.message }));
    if (!res.ok) return console.log(`Cache refresh skipped (${res.status}); restart or redeploy to pick up the changes.`);
  }
  console.log(`Refreshed the site cache for ${changes.length} pages and clinics.`);
}

const clinics: { key: string; slugs: { ar: string; en: string } }[] = [];
try {
  let changed = 0;
  await db.transaction(async (tx) => {
    for (const [key, { title, description }] of Object.entries(seoPages)) {
      const [page] = await tx.select().from(s.page).where(eq(s.page.key, key));
      if (!page) throw Error(`Page "${key}" not found`);
      for (const locale of ["ar", "en"] as const) {
        const where = and(eq(s.pageTranslation.pageId, page.id), eq(s.pageTranslation.locale, locale));
        const [row] = await tx.select().from(s.pageTranslation).where(where);
        if (!row) throw Error(`Page "${key}" has no ${locale} translation`);
        if (row.metaTitle === title[locale] && row.metaDescription === description[locale]) continue;
        console.log(`${key}/${locale}: "${row.metaTitle}" -> "${title[locale]}"`);
        await tx.update(s.pageTranslation).set({ metaTitle: title[locale], metaDescription: description[locale], contentUpdatedAt: now }).where(where);
        changed++;
      }
    }
    for (const [key, { title, description }] of Object.entries(seoClinics)) {
      const [clinic] = await tx.select().from(s.clinic).where(eq(s.clinic.key, key));
      if (!clinic) throw Error(`Clinic "${key}" not found`);
      for (const locale of ["ar", "en"] as const) {
        const where = and(eq(s.clinicTranslation.clinicId, clinic.id), eq(s.clinicTranslation.locale, locale));
        const [row] = await tx.select().from(s.clinicTranslation).where(where);
        if (!row) throw Error(`Clinic "${key}" has no ${locale} translation`);
        if (row.metaTitle === title[locale] && row.metaDescription === description[locale]) continue;
        console.log(`clinic ${key}/${locale}: "${row.metaTitle ?? row.name}" -> "${title[locale]}"`);
        await tx.update(s.clinicTranslation).set({ metaTitle: title[locale], metaDescription: description[locale], contentUpdatedAt: now }).where(where);
        changed++;
      }
      clinics.push({ key, slugs: { ar: "", en: "" } });
      const rows = await tx.select().from(s.clinicTranslation).where(eq(s.clinicTranslation.clinicId, clinic.id));
      clinics.at(-1)!.slugs = Object.fromEntries(rows.map((r) => [r.locale, r.slug])) as { ar: string; en: string };
    }
    if (!apply) throw Error("preview");
  });
  console.log(changed ? `Applied ${changed} change(s).` : "Already up to date. No changes.");
  await revalidate(Object.keys(seoPages));
} catch (e) {
  if ((e as Error).message !== "preview") throw e;
  console.log("Preview only. Run with --apply to write.");
} finally {
  await pool.end();
}
