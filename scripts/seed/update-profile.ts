/** Applies profile-content.ts (title, qualifications, technique copy, FAQs). Preview by default; --apply writes. Safe to repeat. */
import { and, eq, isNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as s from "../../src/server/db/schema";
import { uuidv7 } from "../../src/server/db/uuid";
import { credentials, faqs, person, story, techniques, title } from "./profile-content";

if (!process.env.DATABASE_URL) throw Error("DATABASE_URL required");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema: s });
const apply = process.argv.includes("--apply");
const preview = new Error("preview");
const now = new Date();
const locales = ["ar", "en"] as const;
// "media" also refreshes the cached person and techniques.
const changes: Record<string, unknown>[] = [{ type: "media" }];

try {
  await db.transaction(async (tx) => {
    const [p] = await tx.select().from(s.person).where(eq(s.person.key, "dr-hoda-hatem"));
    if (!p) throw Error("Person not found");
    for (const locale of locales)
      await tx.update(s.personTranslation)
        .set({ jobTitle: person.jobTitle[locale], shortBio: person.shortBio[locale], bio: person.bio[locale], signatureTitle: person.signatureTitle[locale], contentUpdatedAt: now })
        .where(and(eq(s.personTranslation.personId, p.id), eq(s.personTranslation.locale, locale)));

    const existing = await tx.select().from(s.credential).where(eq(s.credential.personId, p.id));
    for (const [sort, c] of credentials.entries()) {
      const row = existing.find((e) => e.title.en === c.title.en);
      if (row) await tx.update(s.credential).set({ ...c, sort }).where(eq(s.credential.id, row.id));
      else await tx.insert(s.credential).values({ personId: p.id, type: "degree", ...c, sort });
    }

    const patches = {
      about: { lead: person.shortBio, body: story, signTitle: title },
      footer: { brandText: person.jobTitle },
    };
    for (const [type, patch] of Object.entries(patches))
      await tx.update(s.pageSection).set({ content: sql`content || ${JSON.stringify(patch)}::jsonb` }).where(eq(s.pageSection.type, type as "about"));
    // The three care principles were dropped from the About section.
    await tx.update(s.pageSection).set({ content: sql`content - 'principles'` }).where(eq(s.pageSection.type, "about"));
    await tx.update(s.pageSection).set({ content: sql`jsonb_set(content, '{items,0,v}', ${JSON.stringify(title)}::jsonb)` }).where(eq(s.pageSection.type, "creds"));

    const ids = new Map<string, string>();
    for (const [key, copy] of Object.entries(techniques)) {
      const [t] = await tx.select().from(s.technique).where(and(eq(s.technique.key, key), isNull(s.technique.archivedAt)));
      if (!t) throw Error(`Technique "${key}" not found; run content:elite first`);
      ids.set(key, t.id);
      for (const locale of locales)
        await tx.update(s.techniqueTranslation)
          .set({ metaTitle: copy.metaTitle[locale], metaDescription: copy.summary[locale], summary: copy.summary[locale], lead: copy.summary[locale], description: copy.description[locale], contentUpdatedAt: now })
          .where(and(eq(s.techniqueTranslation.techniqueId, t.id), eq(s.techniqueTranslation.locale, locale)));
    }

    // Highest concentration in the range, so the comparison table must not show it as the mildest.
    await tx.update(s.technique).set({ intensity: 3 }).where(eq(s.technique.id, ids.get("tide-pro")!));

    const [category] = await tx.select().from(s.faqCategory).limit(1);
    for (const [i, f] of faqs.entries()) {
      const [found] = await tx.select({ id: s.faqTranslation.faqId }).from(s.faqTranslation).where(eq(s.faqTranslation.slug, f.slug)).limit(1);
      const id = found?.id ?? uuidv7();
      if (!found) {
        await tx.insert(s.faq).values({ id, categoryId: category?.id ?? null, techniqueId: f.technique ? ids.get(f.technique)! : null, sort: 10 + i, primaryPage: f.technique ? "technique" : "hub" });
        await tx.insert(s.faqTranslation).values(locales.map((locale) => ({ faqId: id, locale, slug: f.slug, question: f.question[locale], shortAnswer: f.answer[locale], status: "published" as const })));
      } else for (const locale of locales)
        await tx.update(s.faqTranslation).set({ question: f.question[locale], shortAnswer: f.answer[locale], contentUpdatedAt: now }).where(and(eq(s.faqTranslation.faqId, id), eq(s.faqTranslation.locale, locale)));
      changes.push({ type: "faq", id, slugs: {} });
    }
    changes.push({ type: "section", pageKey: "home" }, { type: "section", pageKey: "about" });
    console.log(`title: ${title.en} / ${title.ar}\n${credentials.length} qualifications, ${ids.size} techniques, ${faqs.length} FAQs`);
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
