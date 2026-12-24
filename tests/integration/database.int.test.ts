// Phase 2 testing gate (plan 12): migrations, data-preservation guarantees, seed, read models.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import { eq } from "drizzle-orm";
import { parse } from "node-html-parser";
import type { PgTable } from "drizzle-orm/pg-core";
import * as s from "@/server/db/schema";
import { seed } from "../../scripts/seed/seed";
// @ts-expect-error plain ESM script without types
import { expectedEntries, migrate } from "../../scripts/migrate.mjs";
import { loadClinics, loadQuiz, loadTechniques, loadPageSections } from "@/server/queries";
import { allCombinations, recommend } from "@/lib/quiz-engine";
import { availableDays, interpolate } from "@/lib/booking-engine";
import { toArabicDigits } from "@/lib/format/digits";
import { originalDays, originalQuiz } from "../unit/reference-code";
import { createTestDb, type TestDb } from "./helpers";

let t: TestDb;

beforeAll(async () => {
  t = await createTestDb();
  await seed(t.appDb(), { log: () => {} });
});
afterAll(async () => { await t?.drop(); });

describe("migrations", () => {
  it("are recorded and a second run applies nothing", async () => {
    const res = await migrate({ url: t.migratorUrl, dir: "drizzle", log: () => {} });
    expect(res.applied).toEqual([]);
    const { rows } = await t.query(t.migratorUrl, "select count(*)::int as n from drizzle.__drizzle_migrations");
    // Held "manual-apply" migrations (v0.6.1) are not counted: they run only when explicitly allowed.
    expect(rows[0].n).toBe(expectedEntries("drizzle", {}).length);
    expect(res.held).toEqual(["0005_drop_newsletter_subscriber"]);
  });

  it("two containers starting at once migrate exactly once (advisory lock)", async () => {
    const fresh = await createTestDb(); // already migrated once by the helper
    try {
      const [a, b] = await Promise.all([
        migrate({ url: fresh.migratorUrl, dir: "drizzle", log: () => {} }),
        migrate({ url: fresh.migratorUrl, dir: "drizzle", log: () => {} }),
      ]);
      expect([...a.applied, ...b.applied]).toEqual([]);
    } finally { await fresh.drop(); }
  });
});

describe("data preservation (plan 10.1)", () => {
  const PROTECTED = ["booking_request", "booking_status_event", "booking_note", "audit_log", "media", "article", "faq", "technique", "clinic", "phone_lead", "phone_lead_status_event", "user"];

  it.each(PROTECTED)("the app role cannot DELETE from %s", async (table) => {
    await expect(t.query(t.appUrl, `DELETE FROM "${table}"`)).rejects.toMatchObject({ code: "42501" });
  });

  it.each(PROTECTED)("the app role cannot TRUNCATE %s", async (table) => {
    await expect(t.query(t.appUrl, `TRUNCATE "${table}"`)).rejects.toMatchObject({ code: "42501" });
  });

  it("the app role cannot UPDATE append-only history", async () => {
    await expect(t.query(t.appUrl, "UPDATE audit_log SET action = 'x'")).rejects.toMatchObject({ code: "42501" });
    await expect(t.query(t.appUrl, "UPDATE booking_status_event SET to_status = 'new'")).rejects.toMatchObject({ code: "42501" });
  });

  it("append-only triggers stop even the table owner", async () => {
    await t.query(t.migratorUrl, "INSERT INTO audit_log (id, action, entity_type) VALUES (gen_random_uuid(), 'test', 'test')");
    await expect(t.query(t.migratorUrl, "UPDATE audit_log SET action = 'changed'")).rejects.toThrow(/append-only/);
    await expect(t.query(t.migratorUrl, "DELETE FROM audit_log")).rejects.toThrow(/append-only/);
    await expect(t.query(t.migratorUrl, "TRUNCATE booking_note")).rejects.toThrow(/append-only/);
  });

  it("reserved technique slugs are rejected by the database", async () => {
    await expect(t.query(t.migratorUrl, "UPDATE technique_translation SET slug = 'compare' WHERE locale = 'en' AND slug = 'elite-plus'")).rejects.toThrow(/technique_slug_not_reserved/);
  });
});

describe("seed (insert-only)", () => {
  it("creates the documented content", async () => {
    const db = t.appDb();
    const count = async (table: PgTable) => (await db.select().from(table)).length;
    expect(await count(s.technique)).toBe(5);
    expect(await count(s.clinic)).toBe(3);
    expect(await count(s.faq)).toBe(7);
    expect(await count(s.processStep)).toBe(5);
    expect(await count(s.quizQuestion)).toBe(5);
    expect(await count(s.quizOutcome)).toBe(5);
    expect(await count(s.healthCondition)).toBe(7);
    expect(await count(s.pageSection)).toBe(16);
    expect(await count(s.role)).toBe(8); // v0.8 adds Lead handler
    expect(await count(s.media)).toBe(12);
  });

  it("a second run inserts nothing", async () => {
    const { inserted } = await seed(t.appDb(), { log: () => {} });
    expect(inserted).toEqual({});
  });

  it("never overwrites an owner's edit", async () => {
    const db = t.appDb();
    await db.update(s.techniqueTranslation).set({ tag: "Edited by the owner" }).where(eq(s.techniqueTranslation.slug, "elite-plus"));
    const { inserted } = await seed(db, { log: () => {} });
    expect(inserted).toEqual({});
    const rows = await db.select().from(s.techniqueTranslation).where(eq(s.techniqueTranslation.slug, "elite-plus"));
    expect(rows.every((r) => r.tag === "Edited by the owner")).toBe(true);
  });

  it("report mode writes nothing", async () => {
    const fresh = await createTestDb();
    try {
      const { inserted } = await seed(fresh.appDb(), { report: true, log: () => {} });
      expect(Object.values(inserted).reduce((a, b) => a + b, 0)).toBeGreaterThan(300);
      const { rows } = await fresh.query(fresh.migratorUrl, "select count(*)::int as n from technique");
      expect(rows[0].n).toBe(0);
    } finally { await fresh.drop(); }
  });

  it("every .en/.ar text of the reference exists in the database (nothing hardcoded is lost)", async () => {
    const dump = JSON.stringify((await t.query(t.migratorUrl, `
      select json_agg(x) from (
        select to_jsonb(t) as x from technique_translation t union all select to_jsonb(t) from technique_highlight t
        union all select to_jsonb(t) from clinic_translation t union all select to_jsonb(t) from faq_translation t
        union all select to_jsonb(t) from article_translation t union all select to_jsonb(t) from article_category_translation t
        union all select to_jsonb(t) from page_section t union all select to_jsonb(t) from process_step t
        union all select to_jsonb(t) from testimonial t union all select to_jsonb(t) from nav_item t
        union all select to_jsonb(t) from ui_string t union all select to_jsonb(t) from setting t
        union all select to_jsonb(t) from health_condition t union all select to_jsonb(t) from quiz_question t
        union all select to_jsonb(t) from quiz_option t union all select to_jsonb(t) from quiz_outcome t
        union all select to_jsonb(t) from person_translation t union all select to_jsonb(t) from faq_category t
      ) q`)).rows[0].json_agg);
    // Strings the components compose from stored parts, composed here the same way.
    const db = t.appDb();
    const ui = Object.fromEntries((await db.select().from(s.uiString)).map((r) => [r.key, r]));
    const composed: string[] = [];
    const cats = await db.select().from(s.articleCategoryTranslation);
    const arts = await db.select({ a: s.article, tr: s.articleTranslation }).from(s.article).innerJoin(s.articleTranslation, eq(s.articleTranslation.articleId, s.article.id));
    for (const { a, tr } of arts) {
      const cat = cats.find((c) => c.categoryId === a.categoryId && c.locale === tr.locale)!;
      const minutes = tr.locale === "ar" ? toArabicDigits(tr.readingMinutes) : tr.readingMinutes;
      composed.push(interpolate(ui["journal.meta"]![tr.locale], { category: cat.name, minutes }));
    }
    const footer = (await loadPageSections(db, "home")).find((x) => x.type === "footer")!.content as { disclaimer: { label: { en: string; ar: string }; text: { en: string; ar: string } } };
    for (const l of ["en", "ar"] as const) composed.push(`${footer.disclaimer.label[l]} ${footer.disclaimer.text[l]}`);
    const haystack = dump + JSON.stringify(composed);
    const root = parse(fs.readFileSync("reference/atelier.html", "utf8"));
    // Removed by decision 7 (date only): time-slot copy no longer exists.
    const removed = new Set(["Choose a day and time.", "اختر اليوم والميعاد."]);
    const missing: string[] = [];
    for (const el of root.querySelectorAll(".en, .ar")) {
      const text = el.text.replace(/\s+/g, " ").trim().replaceAll("&amp;", "&");
      if (!text || removed.has(text)) continue;
      if (!haystack.includes(JSON.stringify(text).slice(1, -1))) missing.push(text);
    }
    // Copy the owner has since rewritten or removed (About story and principles, CMC Mall name, closing quote).
    const changed: string[] = JSON.parse(fs.readFileSync("tests/integration/changed-reference-copy.json", "utf8"));
    expect(missing.filter((x) => !changed.includes(x))).toEqual([]);
  });
});

describe("read models drive the engines", () => {
  it("the quiz from the database gives the reference's result for all 48 combinations", async () => {
    const quiz = await loadQuiz(t.appDb());
    const original = originalQuiz();
    const combos = allCombinations(quiz.definition);
    expect(combos).toHaveLength(48);
    for (const answers of combos) {
      const indexes = quiz.definition.questions.map((q) => q.options.findIndex((o) => o.id === answers[q.id]));
      const { outcomeId } = recommend(quiz.definition, answers);
      expect(quiz.outcomes[outcomeId]!.techniqueKey).toBe(original(indexes));
    }
  });

  it("clinic hours from the database give the reference's booking days", async () => {
    const clinics = await loadClinics(t.appDb(), "ar");
    expect(clinics.map((c) => c.key)).toEqual(["tanta", "zagazig", "cairo"]);
    const original = originalDays();
    const now = new Date(2026, 9, 14, 10);
    for (const c of clinics) {
      expect(availableDays("2026-10-14", { weekdays: c.hours.map((h) => h.weekday) })).toEqual(original(c.key, now));
    }
    expect(clinics.find((c) => c.key === "cairo")!.name).toBe("القاهرة، سي إم سي مول");
  });

  it("techniques load in canonical order with Latin slugs in both languages", async () => {
    for (const locale of ["ar", "en"] as const) {
      const rows = await loadTechniques(t.appDb(), locale);
      expect(rows.map((r) => r.slug)).toEqual(["elite-shot", "elite-plus", "elite-less", "elite-fit", "elite-tide"]);
    }
  });

  it("the homepage has its 16 sections in reference order", async () => {
    const sections = await loadPageSections(t.appDb(), "home");
    expect(sections.map((x) => x.type)).toEqual(["hero", "creds", "about", "philosophy", "difference", "shot", "index", "compare", "quiz", "process", "results", "clinics", "journal", "faq", "closing", "footer"]);
  });
});
