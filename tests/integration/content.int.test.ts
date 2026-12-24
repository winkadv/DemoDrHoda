// Phase 3: the read models behind the homepage and inner routes, against real Postgres.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import * as s from "@/server/db/schema";
import * as q from "@/server/queries";
import { seed } from "../../scripts/seed/seed";
import { uuidv7 } from "@/server/db/uuid";
import { createTestDb, type TestDb } from "./helpers";

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); await seed(t.appDb(), { log: () => {} }); });
afterAll(async () => { await t?.drop(); });

describe("articles", () => {
  it("lists published articles, featured first, with category keys", async () => {
    const { total, items } = await q.loadArticles(t.appDb(), "en");
    expect(total).toBe(5);
    expect(items[0]!.featured).toBe(true);
    expect(new Set(items.map((a) => a.categoryKey))).toEqual(new Set(["appetite", "techniques", "life"]));
  });

  it("production seed leaves out sample reviews and articles", async () => {
    const fresh = await createTestDb();
    try {
      await seed(fresh.appDb(), { log: () => {}, samples: false });
      expect((await q.loadArticles(fresh.appDb(), "ar")).total).toBe(0);
      expect(await q.loadTestimonials(fresh.appDb(), { homeOnly: false })).toEqual([]);
    } finally { await fresh.drop(); }
  });

  it("samples are flagged and noindex (launch blocker, plan 15.2)", async () => {
    const { items } = await q.loadArticles(t.appDb(), "ar");
    expect(items.every((a) => a.isSample && a.noindex)).toBe(true);
  });

  it("paginates with limit/offset and filters by category", async () => {
    const db = t.appDb();
    const page2 = await q.loadArticles(db, "en", { limit: 2, offset: 2 });
    expect(page2.total).toBe(5);
    expect(page2.items).toHaveLength(2);
    const techniques = await q.loadArticles(db, "en", { categoryKey: "techniques" });
    expect(techniques.total).toBe(2);
  });

  it("excludes drafts, future publish dates and archived articles", async () => {
    const db = t.appDb();
    const cat = (await db.select().from(s.articleCategory).limit(1))[0]!;
    const person = (await db.select().from(s.person).limit(1))[0]!;
    const mk = async (status: "draft" | "published", publishedAt: Date, archived = false) => {
      const id = uuidv7();
      await db.insert(s.article).values({ id, authorId: person.id, categoryId: cat.id, archivedAt: archived ? new Date() : null });
      await db.insert(s.articleTranslation).values({ articleId: id, locale: "en", slug: `x-${id.slice(-8)}`, title: "X", status, publishedAt });
    };
    await mk("draft", new Date("2026-01-01"));
    await mk("published", new Date("2999-01-01"));
    await mk("published", new Date("2026-01-01"), true);
    expect((await q.loadArticles(db, "en")).total).toBe(5);
  });

  it("finds an article by slug with its published alternates", async () => {
    const { items } = await q.loadArticles(t.appDb(), "en");
    const a = await q.loadArticleBySlug(t.appDb(), "en", items[0]!.slug);
    expect(a?.alternates).toEqual({ ar: items[0]!.slug, en: items[0]!.slug });
    expect(await q.loadArticleBySlug(t.appDb(), "en", "does-not-exist")).toBeNull();
  });
});

describe("other read models", () => {
  it("FAQs: 7 published, all shown on the homepage, all with the hub as primary page", async () => {
    const all = await q.loadFaqs(t.appDb(), "ar");
    expect(all).toHaveLength(7);
    expect((await q.loadFaqs(t.appDb(), "ar", { homeOnly: true }))).toHaveLength(7);
    expect(all.every((f) => f.primaryPage === "hub")).toBe(true);
  });

  it("testimonials: 3 samples with their technique", async () => {
    const r = await q.loadTestimonials(t.appDb(), { homeOnly: true });
    expect(r.map((x) => x.brandName)).toEqual(["Elite Shot", "Elite Less", "Elite Fit"]);
  });

  it("media: public objects with localized alt text", async () => {
    const m = await q.loadMedia(t.appDb(), "ar");
    expect(Object.keys(m)).toHaveLength(12);
    expect(Object.values(m).some((x) => x.alt === "د. هدى حاتم جالسة في عيادتها")).toBe(true);
  });

  it("navigation: header items point to page keys (decision 6), footer techniques to entities", async () => {
    const nav = await q.loadNav(t.appDb());
    expect(nav.filter((n) => n.location === "header").map((n) => n.targetRef)).toEqual(["about", "techniques", "results", "journal", "clinics"]);
    expect(nav.filter((n) => n.location === "footer_techniques").map((n) => n.targetRef)).toEqual(["technique:shot", "technique:plus", "technique:less", "technique:fit", "technique:tide"]);
  });

  it("inner pages exist in both languages; privacy holds the real policy and is indexable", async () => {
    for (const key of ["home", "techniques", "clinics", "journal", "faq", "privacy"]) {
      for (const l of ["ar", "en"] as const) expect(await q.loadPage(t.appDb(), key, l), `${key} ${l}`).not.toBeNull();
    }
    const privacy = (await q.loadPage(t.appDb(), "privacy", "en"))!;
    expect(privacy.noindex).toBe(false);
    expect((privacy.body as { paragraphs: string[] }).paragraphs.length).toBeGreaterThan(10);
    expect((await q.loadPage(t.appDb(), "home", "en"))!.metaDescription).toMatch(/Tanta, Zagazig and Cairo/);
  });

  it("technique slugs exist in both languages for hreflang", async () => {
    const slugs = await q.loadTechniqueSlugs(t.appDb());
    expect(slugs.plus).toEqual({ ar: "elite-plus", en: "elite-plus" });
    expect(Object.keys(slugs)).toHaveLength(5);
  });

  it("archived techniques disappear from every read model", async () => {
    const db = t.ownerDb();
    await db.update(s.technique).set({ archivedAt: new Date() }).where(eq(s.technique.key, "tide"));
    expect((await q.loadTechniques(t.appDb(), "en")).map((x) => x.key)).not.toContain("tide");
    expect(Object.keys(await q.loadTechniqueSlugs(t.appDb()))).not.toContain("tide");
    await db.update(s.technique).set({ archivedAt: null }).where(eq(s.technique.key, "tide"));
  });

  it("the person has no credentials until verified data is provided (D-1)", async () => {
    const p = await q.loadPerson(t.appDb(), "dr-hoda-hatem", "en");
    expect(p?.name).toBe("Dr. Hoda Hatem");
    expect(p?.credentials).toEqual([]);
  });
});
