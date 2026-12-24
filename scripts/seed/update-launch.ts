/**
 * Prepares a database for launch: archives the sample reviews and articles (real ones are added in the
 * dashboard and are never touched) and saves the privacy policy while it is still the placeholder.
 * Preview by default; --apply writes. Nothing is deleted. Safe to repeat.
 */
import { and, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as s from "../../src/server/db/schema";
import { privacy } from "./privacy-content";

if (!process.env.DATABASE_URL) throw Error("DATABASE_URL required");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema: s });
const apply = process.argv.includes("--apply");
const preview = new Error("preview");
const now = new Date();

try {
  await db.transaction(async (tx) => {
    const reviews = await tx.update(s.testimonial).set({ archivedAt: now }).where(and(eq(s.testimonial.isSample, true), isNull(s.testimonial.archivedAt))).returning({ id: s.testimonial.id });
    const articles = await tx.update(s.article).set({ archivedAt: now }).where(and(eq(s.article.isSample, true), isNull(s.article.archivedAt))).returning({ id: s.article.id });
    const [page] = await tx.select().from(s.page).where(eq(s.page.key, "privacy"));
    if (!page) throw Error("Privacy page not found; run the seed first");
    let policies = 0;
    for (const locale of ["ar", "en"] as const) {
      const where = and(eq(s.pageTranslation.pageId, page.id), eq(s.pageTranslation.locale, locale));
      const [row] = await tx.select().from(s.pageTranslation).where(where);
      // The placeholder is one paragraph; anything longer is a real policy and is kept.
      if (!row || ((row.body as { paragraphs?: string[] } | null)?.paragraphs?.length ?? 0) > 1) continue;
      await tx.update(s.pageTranslation).set({ body: { paragraphs: privacy.body[locale] }, metaDescription: privacy.description[locale], noindex: false, contentUpdatedAt: now }).where(where);
      policies++;
    }
    console.log(`${reviews.length} sample reviews and ${articles.length} sample articles archived, ${policies} privacy texts saved`);
    if (!apply) throw preview;
  });
  console.log("Applied.");
  const { SITE_URL, REVALIDATE_SECRET } = process.env;
  const none = { ar: "", en: "" };
  const changes = [{ type: "testimonials" }, { type: "article", id: "samples", slugs: {}, categoryKey: "samples", categorySlugs: none }, { type: "section", pageKey: "privacy" }];
  let ok = !!SITE_URL && !!REVALIDATE_SECRET;
  for (const change of ok ? changes : [])
    ok &&= await fetch(`${SITE_URL}/api/revalidate`, {
      method: "POST", headers: { authorization: `Bearer ${REVALIDATE_SECRET}`, "content-type": "application/json" }, body: JSON.stringify({ change }),
    }).then((r) => r.ok, () => false);
  console.log(ok ? "Site cache refreshed." : "Cache not refreshed; restart or redeploy the site.");
} catch (e) {
  if (e !== preview) throw e;
  console.log("Preview only. Run with --apply to write.");
} finally {
  await pool.end();
}
