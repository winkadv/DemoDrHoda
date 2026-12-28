// Phase 6c: website content in the admin (reviews, articles, FAQs, texts, pages, media), against real Postgres.
import { execFileSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import * as s from "@/server/db/schema";
import * as q from "@/server/queries";
import { seed } from "../../scripts/seed/seed";
import { createAccount } from "@/server/auth/accounts";
import { loadPrincipal, type Principal } from "@/server/rbac/principal";
import {
  addResult, setMediaArchived, setResult, articleCategories, listArticlesAdmin, listMediaAdmin, listPagesAdmin, saveArticle, saveFaq, savePageTexts, saveTestimonial, saveUiString,
  setArticleArchived, setArticlePublished, setFaqPublished, setTestimonialArchived, setTestimonialPublished, uploadMedia,
} from "@/server/admin/content";
import { uuidv7 } from "@/server/db/uuid";
import { createTestDb, type TestDb } from "./helpers";

let t: TestDb;
let db: ReturnType<TestDb["appDb"]>;
let owner: Principal, author: Principal, editor: Principal;
const launchCheck = () => {
  try { return { ok: true, out: execFileSync(process.execPath, ["scripts/launch-check.mjs"], { env: { ...process.env, DATABASE_URL: t.appUrl }, encoding: "utf8" }) }; }
  catch (e) { return { ok: false, out: String((e as { stdout?: string }).stdout ?? "") }; }
};
const side = (title: string, slug: string, body = "First paragraph.\n\nSecond paragraph.") => ({ title, slug, excerpt: "", body, metaTitle: "", metaDescription: "" });

beforeAll(async () => {
  t = await createTestDb();
  db = t.appDb();
  await seed(db, { log: () => {} });
  const ownerId = uuidv7();
  await db.insert(s.user).values({ id: ownerId, name: "Owner", username: "owner", mustChangePassword: false });
  const roles = Object.fromEntries((await db.select().from(s.role)).map((r) => [r.key, r.id]));
  await db.insert(s.userRole).values({ userId: ownerId, roleId: roles.owner! });
  owner = (await loadPrincipal(db, ownerId))!;
  const mk = async (key: string, username: string) => {
    const r = await createAccount(db, owner, { name: key, username, adminLocale: "en", roles: [{ roleId: roles[key]!, clinicId: null }], grants: [] });
    const id = r.ok ? r.userId : "";
    await db.update(s.user).set({ mustChangePassword: false }).where(eq(s.user.id, id));
    return (await loadPrincipal(db, id))!;
  };
  author = await mk("author", "writer");
  editor = await mk("editor", "editor");
});
afterAll(async () => { await t?.drop(); });

describe("reviews and the launch blocker", () => {
  it("the seeded samples block the launch", () => {
    const r = launchCheck();
    expect(r.ok).toBe(false);
    expect(r.out).toMatch(/3 still published/);
  });
  it("a real review cannot be published without a consent date; with it, it is published", async () => {
    const res = await saveTestimonial(db, editor, null, { quote: { ar: "تجربة ممتازة", en: "A great experience" }, name: { ar: "س. م.", en: "S. M." }, techniqueId: null, showOnHome: true, sort: 0, isSample: false });
    expect(res.ok).toBe(true);
    const id = res.ok ? res.id : "";
    expect(await setTestimonialPublished(db, editor, id, true)).toEqual({ ok: false, error: "consentRequired" });
    expect((await setTestimonialPublished(db, editor, id, true, "2026-10-01")).ok).toBe(true);
    const [row] = await db.select().from(s.testimonial).where(eq(s.testimonial.id, id));
    expect(row!.status).toBe("published");
    expect(row!.consentRecordId).not.toBeNull();
    expect((await q.loadTestimonials(db, { homeOnly: true })).some((x) => x.id === id)).toBe(true);
  });
  it("archiving the samples and the sample articles clears the launch check (rows kept)", async () => {
    for (const r of await db.select().from(s.testimonial).where(eq(s.testimonial.isSample, true))) expect((await setTestimonialArchived(db, editor, r.id, true)).ok).toBe(true);
    for (const a of (await listArticlesAdmin(db)).filter((x) => x.isSample)) expect((await setArticleArchived(db, editor, a.id, true)).ok).toBe(true);
    const r = launchCheck();
    expect(r.out).toMatch(/No sample content is published/);
    expect(r.ok).toBe(true);
    expect((await db.select().from(s.testimonial).where(eq(s.testimonial.isSample, true))).length).toBe(3);
  });
});

describe("before/after images", () => {
  const store = { put: async () => {} };
  const image = async (color: string) => new Uint8Array(await sharp({ create: { width: 108, height: 135, channels: 3, background: color } }).png().toBuffer());
  const shown = async () => (await q.loadResults(db)).map((r) => r.id);

  it("need only the image and a consent date, and are published newest first", async () => {
    expect(await addResult(db, editor, { bytes: await image("red"), consentDate: "" }, store)).toEqual({ ok: false, error: "photoConsentRequired" });
    expect(await addResult(db, author, { bytes: await image("red"), consentDate: "2026-12-01" }, store)).toEqual({ ok: false, error: "notFound" });
    const a = await addResult(db, editor, { bytes: await image("red"), consentDate: "2026-12-01" }, store);
    const b = await addResult(db, editor, { bytes: await image("blue"), consentDate: "2026-12-01" }, store);
    if (!a.ok || !b.ok) throw new Error("not added");
    expect(await shown()).toEqual([b.id, a.id]);
    expect((await q.loadResults(db))[0]).toMatchObject({ width: 108, height: 135 });
    expect(await addResult(db, editor, { bytes: await image("red"), consentDate: "2026-12-01" }, store)).toEqual({ ok: false, error: "duplicateResult" });

    expect((await setResult(db, editor, a.id, "first")).ok).toBe(true);
    expect(await shown()).toEqual([a.id, b.id]);
    expect((await setResult(db, editor, a.id, "unpublish")).ok).toBe(true);
    expect(await shown()).toEqual([b.id]);
    expect((await setResult(db, editor, a.id, "publish")).ok).toBe(true);
    expect((await setResult(db, editor, b.id, "archive")).ok).toBe(true);
    expect(await shown()).toEqual([a.id]);
    expect(await setResult(db, author, a.id, "archive")).toEqual({ ok: false, error: "notFound" });
    expect(await setResult(db, editor, a.id, "toString" as "first")).toEqual({ ok: false, error: "notFound" });
    // Archiving the image itself takes the result off the site too.
    const [row] = await db.select().from(s.resultCase).where(eq(s.resultCase.id, a.id));
    expect((await setMediaArchived(db, owner, row!.posterMediaId!, true)).ok).toBe(true);
    expect(await shown()).toEqual([]);
  });
});

describe("articles", () => {
  let id = "";
  it("authors create drafts; slugs must be valid and unique per language", async () => {
    const cats = await articleCategories(db);
    expect(await saveArticle(db, author, null, { categoryId: cats[0]!.id, featured: false, isSample: false, coverMediaId: null, ar: side("عنوان", "Bad Slug"), en: side("Title", "ok-slug") })).toEqual({ ok: false, error: "badSlugOrTitle" });
    const res = await saveArticle(db, author, null, { categoryId: cats[0]!.id, featured: false, isSample: false, coverMediaId: null, ar: side("الشهية والوزن", "appetite-weight-ar"), en: side("Appetite and weight", "appetite-weight") });
    expect(res.ok).toBe(true);
    id = res.ok ? res.id : "";
    expect(await saveArticle(db, author, null, { categoryId: cats[0]!.id, featured: false, isSample: false, coverMediaId: null, ar: side("آخر", "other-ar"), en: side("Other", "appetite-weight") })).toEqual({ ok: false, error: "slugTaken" });
    const [tr] = await db.select().from(s.articleTranslation).where(eq(s.articleTranslation.articleId, id));
    expect(tr!.status).toBe("draft");
    expect(tr!.body).toEqual({ paragraphs: ["First paragraph.", "Second paragraph."] });
  });
  it("authors cannot publish and cannot edit someone else's article", async () => {
    expect(await setArticlePublished(db, author, id, true)).toEqual({ ok: false, error: "notFound" });
    const other = (await listArticlesAdmin(db)).find((a) => a.isSample)!;
    const cats = await articleCategories(db);
    expect(await saveArticle(db, author, other.id, { categoryId: cats[0]!.id, featured: false, isSample: true, coverMediaId: null, ar: side("x", "x-ar"), en: side("x", "x-en") })).toEqual({ ok: false, error: "notFound" });
  });
  it("publishing shows it on the site; renaming a published slug keeps the old URL working", async () => {
    expect((await setArticlePublished(db, editor, id, true)).ok).toBe(true);
    expect((await q.loadArticles(db, "en")).items.some((a) => a.slug === "appetite-weight")).toBe(true);
    const a = (await listArticlesAdmin(db)).find((x) => x.id === id)!;
    const res = await saveArticle(db, editor, id, { categoryId: a.categoryId, featured: false, isSample: false, coverMediaId: null, ar: side("الشهية والوزن", "appetite-weight-ar"), en: side("Appetite and weight", "appetite-and-weight") });
    expect(res.ok).toBe(true);
    expect((await q.loadRedirects(db))["/en/journal/appetite-weight"]).toEqual({ to: "/en/journal/appetite-and-weight", status: 301 });
    expect((await db.select().from(s.revision).where(eq(s.revision.entityId, id))).length).toBe(2);
  });
});

describe("FAQs, site texts and pages", () => {
  it("FAQs are created as drafts and published in both languages", async () => {
    const res = await saveFaq(db, editor, null, { showOnHome: false, sort: 9, ar: { question: "سؤال؟", answer: "إجابة.", slug: "question-ar" }, en: { question: "Question?", answer: "Answer.", slug: "question-en" } });
    const id = res.ok ? res.id : "";
    expect((await q.loadFaqs(db, "en")).some((f) => f.faqId === id)).toBe(false);
    expect((await setFaqPublished(db, editor, id, true)).ok).toBe(true);
    expect((await q.loadFaqs(db, "ar")).some((f) => f.faqId === id)).toBe(true);
  });
  it("site texts (D-21 copy) are editable in both languages, never emptied", async () => {
    expect(await saveUiString(db, editor, "lead.title", { ar: "", en: "x" })).toEqual({ ok: false, error: "required" });
    expect((await saveUiString(db, editor, "lead.title", { ar: "مكالمة من العيادة", en: "A call from the clinic" })).ok).toBe(true);
    expect((await q.loadUiStrings(db, "en"))["lead.title"]).toBe("A call from the clinic");
    expect(await saveUiString(db, author, "lead.title", { ar: "x", en: "x" })).toEqual({ ok: false, error: "notFound" });
  });
  it("the privacy page text and its noindex flag are editable", async () => {
    const res = await savePageTexts(db, owner, "privacy", { noindex: false, ar: { title: "الخصوصية", metaTitle: "", metaDescription: "", body: "فقرة أولى.\n\nفقرة ثانية." }, en: { title: "Privacy", metaTitle: "", metaDescription: "", body: "One.\n\nTwo." } });
    expect(res.ok).toBe(true);
    const page = (await listPagesAdmin(db)).find((x) => x.key === "privacy")!;
    expect(page.en!.body).toEqual({ paragraphs: ["One.", "Two."] });
    expect(page.en!.noindex).toBe(false);
  });
});

describe("media uploads", () => {
  it("re-encodes images, strips metadata, rejects other files, dedupes by content", async () => {
    const puts: { key: string; body: Uint8Array }[] = [];
    const store = { put: async (_b: string, key: string, body: Uint8Array) => { puts.push({ key, body }); } };
    const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#0f4c4a" } }).withMetadata({ exif: { IFD0: { Artist: "secret" } } }).jpeg().toBuffer();
    const res = await uploadMedia(db, editor, { bytes: new Uint8Array(png), altAr: "صورة", altEn: "Image" }, store);
    expect(res.ok).toBe(true);
    const m = (await listMediaAdmin(db)).find((x) => x.id === (res.ok ? res.id : ""))!;
    expect([m.width, m.height, m.mime]).toEqual([40, 30, "image/jpeg"]);
    expect(m.alt).toEqual({ ar: "صورة", en: "Image" });
    expect(puts[0]!.key).toMatch(/^media\/[0-9a-f]{16}\.jpg$/);
    expect((await sharp(puts[0]!.body).metadata()).exif).toBeUndefined();
    expect(await uploadMedia(db, editor, { bytes: new TextEncoder().encode("<svg onload=alert(1)>"), altAr: "", altEn: "" }, store)).toEqual({ ok: false, error: "badType" });
    expect((await uploadMedia(db, editor, { bytes: new Uint8Array(png), altAr: "", altEn: "" }, store)).ok).toBe(true);
    expect(puts).toHaveLength(1);
    expect(await uploadMedia(db, author, { bytes: new Uint8Array(png), altAr: "", altEn: "" }, store)).toMatchObject({ ok: true });
    const lead = await createAccount(db, owner, { name: "lead", username: "lead1", adminLocale: "en", roles: [], grants: [{ permission: "lead.view", clinicId: null }] });
    await db.update(s.user).set({ mustChangePassword: false }).where(eq(s.user.id, lead.ok ? lead.userId : ""));
    expect(await uploadMedia(db, (await loadPrincipal(db, lead.ok ? lead.userId : ""))!, { bytes: new Uint8Array(png), altAr: "", altEn: "" }, store)).toEqual({ ok: false, error: "notFound" });
  });
});
