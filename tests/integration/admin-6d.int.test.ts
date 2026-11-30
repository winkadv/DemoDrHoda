// Phase 6d: homepage sections, techniques, process, menus, redirects, assignment, quiz editor,
// SEO health and private patient photos, against real Postgres.
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import * as s from "@/server/db/schema";
import * as q from "@/server/queries";
import { seed } from "../../scripts/seed/seed";
import { createAccount } from "@/server/auth/accounts";
import { loadPrincipal, type Principal } from "@/server/rbac/principal";
import { listHomeSections, saveSection } from "@/server/admin/sections";
import { assignBooking, assignLead, listNavAdmin, listProcessAdmin, listTechniquesAdmin, saveNavItem, saveProcessStep, saveRedirect, saveTechnique, setRedirectArchived } from "@/server/admin/structure";
import { combinationTable, getDraft, publishDraft, saveDraft, setRule, setTexts } from "@/server/admin/quiz";
import { seoHealth } from "@/server/admin/health";
import { privateMediaObject, uploadMedia } from "@/server/admin/content";
import { createBookingRequest } from "@/server/booking/create";
import { availableDays } from "@/lib/booking-engine";
import { parseKeyRing } from "@/server/crypto";
import { RateLimiter } from "@/server/rate-limit";
import { recommend } from "@/lib/quiz-engine";
import { uuidv7 } from "@/server/db/uuid";
import { createTestDb, type TestDb } from "./helpers";

let t: TestDb;
let db: ReturnType<TestDb["appDb"]>;
let owner: Principal;
let roles: Record<string, string>;
let clinics: Record<string, string>;

async function account(name: string, roleKey: string | null, clinicId: string | null, grants: { permission: string; clinicId: string | null }[] = []) {
  const r = await createAccount(db, owner, { name, username: `u${randomBytes(3).toString("hex")}`, adminLocale: "en", roles: roleKey ? [{ roleId: roles[roleKey]!, clinicId }] : [], grants });
  const id = r.ok ? r.userId : "";
  await db.update(s.user).set({ mustChangePassword: false }).where(eq(s.user.id, id));
  return (await loadPrincipal(db, id))!;
}

beforeAll(async () => {
  t = await createTestDb();
  db = t.appDb();
  await seed(db, { log: () => {} });
  roles = Object.fromEntries((await db.select().from(s.role)).map((r) => [r.key, r.id]));
  clinics = Object.fromEntries((await db.select().from(s.clinic)).map((c) => [c.key, c.id]));
  const ownerId = uuidv7();
  await db.insert(s.user).values({ id: ownerId, name: "Owner", username: "owner", mustChangePassword: false });
  await db.insert(s.userRole).values({ userId: ownerId, roleId: roles.owner! });
  owner = (await loadPrincipal(db, ownerId))!;
});
afterAll(async () => { await t?.drop(); });

describe("homepage sections", () => {
  it("edits change the public homepage text; the structure stays the same; revisions are kept", async () => {
    const hero = (await listHomeSections(db)).find((x) => x.type === "hero")!;
    const before = JSON.stringify(Object.keys(hero.content as object));
    const firstPath = Object.keys(hero.content as object)[0]!;
    const editor = await account("Editor", "editor", null);
    const author = await account("Author", "author", null);
    expect(await saveSection(db, author, hero.id, {})).toEqual({ ok: false, error: "notFound" });
    const lead = JSON.stringify(hero.content).includes('"lead"') ? "lead" : firstPath;
    const res = await saveSection(db, editor, hero.id, { [`${lead}.en`]: "A new opening line" });
    expect(res.ok).toBe(true);
    const after = (await q.loadPageSections(db, "home")).find((x) => x.type === "hero")!;
    expect(JSON.stringify(after.content)).toContain("A new opening line");
    expect(JSON.stringify(Object.keys(after.content as object))).toBe(before);
    expect((await db.select().from(s.revision).where(eq(s.revision.entityId, hero.id))).length).toBe(1);
  });
});

describe("techniques, process, menus", () => {
  it("technique texts are saved in both languages; slugs and brand stay fixed", async () => {
    const x = (await listTechniquesAdmin(db))[0]!;
    const side = (l: "ar" | "en") => ({ name: x[l].name, tag: "New tag " + l, bookingSubtitle: x[l].bookingSubtitle, lead: x[l].lead ?? "", description: x[l].description, bestSuitedFor: x[l].bestSuitedFor, goal: x[l].goal, metaTitle: "", metaDescription: "", bullets: "One\nTwo" });
    expect((await saveTechnique(db, owner, x.id, { ar: side("ar"), en: side("en"), intensity: 2 })).ok).toBe(true);
    const fresh = (await q.loadTechniques(db, "en")).find((y) => y.id === x.id)!;
    expect([fresh.tag, fresh.bullets, fresh.slug, fresh.brandName]).toEqual(["New tag en", ["One", "Two"], x.en.slug, x.brandName]);
    expect(await saveTechnique(db, owner, x.id, { ar: side("ar"), en: side("en"), intensity: 7 })).toEqual({ ok: false, error: "required" });
  });
  it("process bullets must match in both languages", async () => {
    const st = (await listProcessAdmin(db))[0]!;
    const base = { numberLabel: st.numberLabel, title: st.title, body: st.body };
    expect(await saveProcessStep(db, owner, st.id, { ...base, bullets: { ar: "أ\nب", en: "a" } })).toEqual({ ok: false, error: "bulletsMismatch" });
    expect((await saveProcessStep(db, owner, st.id, { ...base, bullets: { ar: "أ\nب", en: "a\nb" } })).ok).toBe(true);
  });
  it("menu items can be renamed and hidden (archived, not deleted)", async () => {
    const item = (await listNavAdmin(db)).find((n) => n.location === "header")!;
    expect((await saveNavItem(db, owner, item.id, { labelAr: "عن", labelEn: "About us", sort: 0, hidden: true })).ok).toBe(true);
    expect((await q.loadNav(db)).some((n) => n.id === item.id)).toBe(false);
    expect((await listNavAdmin(db)).find((n) => n.id === item.id)!.label.en).toBe("About us");
  });
});

describe("redirects", () => {
  it("validates paths, refuses chains and duplicates, archives instead of deleting", async () => {
    expect(await saveRedirect(db, owner, null, { from: "https://evil.example", to: "/en", status: 301 })).toEqual({ ok: false, error: "badPath" });
    expect((await saveRedirect(db, owner, null, { from: "/en/old-a", to: "/en/new-b", status: 301 })).ok).toBe(true);
    expect(await saveRedirect(db, owner, null, { from: "/en/old-a", to: "/en/x", status: 301 })).toEqual({ ok: false, error: "duplicate" });
    expect(await saveRedirect(db, owner, null, { from: "/en/older", to: "/en/old-a", status: 301 })).toEqual({ ok: false, error: "chain" });
    const [r] = await db.select().from(s.redirect).where(eq(s.redirect.fromPath, "/en/old-a"));
    expect((await setRedirectArchived(db, owner, r!.id, true)).ok).toBe(true);
    expect((await q.loadRedirects(db))["/en/old-a"]).toBeUndefined();
  });
});

describe("assignment", () => {
  it("bookings go only to staff who can see that clinic; leads only to lead staff", async () => {
    const ring = parseKeyRing(`k1:${randomBytes(32).toString("base64")}`);
    await createBookingRequest(db, { clinic: "tanta", technique: "shot", date: availableDays("2026-10-14", { weekdays: [0, 1, 3] })[0], age: "30", conditions: ["none"], consent: true, name: "Test", phone: "01001112222", locale: "en", source: "overlay", website: "" }, { ip: "1.1.1.1", keys: { ring, bidxKey: "k".repeat(32) }, limiter: new RateLimiter(), elapsedMs: 9000, now: new Date("2026-10-14T08:00:00Z") });
    const [b] = await db.select().from(s.bookingRequest);
    const tanta = await account("Tanta", "clinic_staff", clinics.tanta!);
    const cairo = await account("Cairo", "clinic_staff", clinics.cairo!);
    expect(await assignBooking(db, owner, b!.id, cairo.userId, loadPrincipal)).toEqual({ ok: false, error: "badAssignee" });
    expect(await assignBooking(db, owner, b!.id, tanta.userId, loadPrincipal)).toEqual({ ok: true });
    expect((await db.select().from(s.bookingRequest).where(eq(s.bookingRequest.id, b!.id)))[0]!.assignedTo).toBe(tanta.userId);
    expect(await assignBooking(db, cairo, b!.id, cairo.userId, loadPrincipal)).toEqual({ ok: false, error: "notFound" });
    await db.insert(s.phoneLead).values({ phoneEnc: "x", phoneBidx: "y", locale: "ar", consentAt: new Date(), consentVersion: "v" });
    const [lead] = await db.select().from(s.phoneLead);
    expect(await assignLead(db, owner, lead!.id, tanta.userId, loadPrincipal)).toEqual({ ok: false, error: "badAssignee" });
  });
});

describe("quiz editor", () => {
  it("edits stay in the draft until published; publishing changes the public quiz and archives old rules", async () => {
    const editor = await account("QuizEditor", null, null, [{ permission: "quiz.view", clinicId: null }, { permission: "quiz.edit", clinicId: null }]);
    const { draft } = await getDraft(db);
    expect(combinationTable(draft)).toHaveLength(48);
    const q1 = draft.questions[0]!;
    const fit = draft.outcomes.find((o) => o.id !== draft.defaultOutcomeId)!;
    let next = setTexts(draft, { [`q:${q1.id}:en`]: "Edited question?" });
    next = { ...next, rules: [] };
    next = setRule(next, { id: "new-rule", outcomeId: fit.id, match: "all", conditions: [{ questionId: q1.id, optionIds: [q1.options[0]!.id] }] });
    expect((await saveDraft(db, editor, next)).ok).toBe(true);
    // Not live yet.
    expect((await q.loadQuiz(db)).questions[0]!.text.en).not.toBe("Edited question?");
    expect(await publishDraft(db, editor)).toEqual({ ok: false, error: "notFound" }); // needs quiz.publish
    expect((await publishDraft(db, owner)).ok).toBe(true);
    const live = await q.loadQuiz(db);
    expect(live.questions[0]!.text.en).toBe("Edited question?");
    expect(live.definition.rules).toHaveLength(1);
    const answers = Object.fromEntries(live.questions.map((x) => [x.id, x.options[0]!.id]));
    expect(recommend(live.definition, answers).outcomeId).toBe(fit.id);
    const archivedRules = (await db.select().from(s.quizRule)).filter((r) => r.archivedAt);
    expect(archivedRules.length).toBeGreaterThan(0);
    expect((await getDraft(db)).unpublished).toBe(false);
  });
  it("a draft that references an archived answer cannot be published", async () => {
    const { draft } = await getDraft(db);
    const opt = draft.rules[0]!.conditions[0]!.optionIds[0]!;
    await saveDraft(db, owner, setTexts(draft, { [`o:${opt}:archived`]: "on" }));
    expect(await publishDraft(db, owner)).toEqual({ ok: false, error: "invalid" });
  });
});

describe("SEO health and private patient photos", () => {
  it("lists the published samples among the issues", async () => {
    const issues = await seoHealth(db);
    expect(issues.filter((i) => i.kind === "samplePublished").length).toBe(8);
  });
  it("patient photos need the private permission and a consent date, go to the private bucket and are readable only with permission", async () => {
    const puts: { bucket: string; key: string }[] = [];
    const store = { put: async (bucket: string, key: string) => { puts.push({ bucket, key }); } };
    const jpg = await sharp({ create: { width: 20, height: 20, channels: 3, background: "#ccc" } }).jpeg().toBuffer();
    const editor = await account("Ed", "editor", null);
    expect(await uploadMedia(db, editor, { bytes: new Uint8Array(jpg), altAr: "", altEn: "", patientPhoto: true, consentDate: "2026-10-01" }, store)).toEqual({ ok: false, error: "notFound" });
    expect(await uploadMedia(db, owner, { bytes: new Uint8Array(jpg), altAr: "", altEn: "before", patientPhoto: true }, store)).toEqual({ ok: false, error: "consentRequired" });
    const res = await uploadMedia(db, owner, { bytes: new Uint8Array(jpg), altAr: "", altEn: "before", patientPhoto: true, consentDate: "2026-10-01" }, store);
    expect(res.ok).toBe(true);
    expect(puts[0]).toMatchObject({ bucket: "media-private" });
    expect(puts[0]!.key.startsWith("private/")).toBe(true);
    const id = res.ok ? res.id : "";
    const [m] = await db.select().from(s.media).where(eq(s.media.id, id));
    expect([m!.bucket, m!.isPatientPhoto, !!m!.consentRecordId]).toEqual(["private", true, true]);
    expect(await privateMediaObject(db, editor, id)).toBeNull();
    expect((await privateMediaObject(db, owner, id))!.id).toBe(id);
    // Never part of the public media list.
    expect(Object.keys(await q.loadMedia(db, "en"))).not.toContain(id);
  });
});
