/**
 * Insert-if-absent seed from reference-content.json (plan 7.5, 10.1).
 * - Creates missing rows by natural key; NEVER updates or deletes existing rows.
 * - Child rows (role permissions, translations, options, ...) are only created together with a
 *   newly created parent, so owner edits made later are never "re-filled".
 * - report mode prints what would be inserted and writes nothing.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { and, eq, type SQL } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { PgTable } from "drizzle-orm/pg-core";
import * as s from "../../src/server/db/schema";
import { uuidv7 } from "../../src/server/db/uuid";
import { ALL_PERMISSIONS, DEFAULT_ROLES, PERMISSIONS, RBAC_CATALOG_VERSION } from "../../src/server/rbac/permissions";
import { DEFAULT_WA_TEMPLATES } from "../../src/lib/whatsapp";
import type { Storage } from "../../src/server/media/storage";

type L = { en: string; ar: string };
type Db = NodePgDatabase<typeof s>;
export interface SeedOptions { report?: boolean; log?: (line: string) => void; storage?: Storage | null; referenceDir?: string }
export interface SeedResult { inserted: Record<string, number> }

const content = JSON.parse(fs.readFileSync(path.resolve("scripts/seed/reference-content.json"), "utf8"));

export const slugify = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 80);

export async function seed(db: Db, opts: SeedOptions = {}): Promise<SeedResult> {
  const { report = false, log = console.log, storage = null } = opts;
  const refDir = opts.referenceDir ?? path.resolve("reference");
  const inserted: Record<string, number> = {};

  /** Inserts `values` unless a row matching `where` exists. Returns the row id and whether it was created. */
  async function ensure<T extends PgTable>(table: T, label: string, where: SQL, values: Record<string, unknown>): Promise<{ id: string; created: boolean }> {
    const found = (await db.select().from(table as PgTable).where(where).limit(1)) as Record<string, unknown>[];
    if (found[0]) return { id: String(found[0].id ?? found[0].key ?? ""), created: false };
    inserted[label] = (inserted[label] ?? 0) + 1;
    const id = (values.id as string) ?? uuidv7();
    if (report) { log(`would insert ${label}`); return { id, created: true }; }
    await db.insert(table).values({ ...values, ...("id" in (table as unknown as Record<string, unknown>) ? { id } : {}) } as never);
    return { id, created: true };
  }
  /** Inserts children only when their parent was just created. */
  async function children<T extends PgTable>(parentCreated: boolean, table: T, label: string, rows: Record<string, unknown>[]) {
    if (!parentCreated || !rows.length) return;
    inserted[label] = (inserted[label] ?? 0) + rows.length;
    if (report) { log(`would insert ${rows.length} ${label}`); return; }
    await db.insert(table).values(rows as never);
  }

  /* ---------------- permissions and roles */
  for (const key of ALL_PERMISSIONS) {
    await ensure(s.permission, "permission", eq(s.permission.key, key), { key, clinicScoped: PERMISSIONS[key].clinicScoped });
  }
  // Default role permission sets are applied once per catalog version (v0.8): a database that has
  // not seen this version gets the missing pairs added (never removed); later runs change nothing,
  // so permissions the Owner removed are never re-added.
  const versionKey = "rbac.catalogVersion";
  const [versionRow] = await db.select().from(s.setting).where(eq(s.setting.key, versionKey));
  const applyCatalog = !versionRow || Number(versionRow.value) < RBAC_CATALOG_VERSION;
  for (const r of DEFAULT_ROLES) {
    const role = await ensure(s.role, "role", eq(s.role.key, r.key), { key: r.key, name: r.name, isSystem: r.isSystem });
    if (!role.created && !applyCatalog) continue;
    const have = new Set((await db.select().from(s.rolePermission).where(eq(s.rolePermission.roleId, role.id))).map((x) => x.permissionKey));
    const missing = r.permissions.filter((p) => !have.has(p));
    if (!missing.length) continue;
    inserted["role_permission"] = (inserted["role_permission"] ?? 0) + missing.length;
    if (report) log(`would insert ${missing.length} role_permission for ${r.key}`);
    else await db.insert(s.rolePermission).values(missing.map((p) => ({ roleId: role.id, permissionKey: p })));
  }
  if (applyCatalog && !versionRow) await ensure(s.setting, "setting", eq(s.setting.key, versionKey), { key: versionKey, value: RBAC_CATALOG_VERSION });

  /* ---------------- media (reference images uploaded to R2 / the local S3 mock) */
  const mediaIds: Record<string, string> = {};
  const mediaFiles: { file: string; alt: L }[] = [
    { file: "assets/logo.png", alt: { en: "Dr. Hoda Hatem", ar: "د. هدى حاتم" } },
    { file: "assets/logo-sand.png", alt: { en: "Dr. Hoda Hatem", ar: "د. هدى حاتم" } },
    { file: "assets/logo-mark.png", alt: { en: "", ar: "" } },
    { file: "assets/logo-mark-sand.png", alt: { en: "", ar: "" } },
    { file: "pics/website1.png", alt: content.sections.hero.imageAlt },
    { file: "pics/website2.png", alt: content.sections.about.portraitAlt },
    { file: "pics/website3.png", alt: { en: "", ar: "" } },
    { file: "assets/dr-hoda.jpg", alt: { en: "Dr. Hoda Hatem", ar: "د. هدى حاتم" } },
    { file: "assets/hoda-elite-coat.jpg", alt: { en: "Dr. Hoda Hatem", ar: "د. هدى حاتم" } },
    { file: "assets/hoda-elite-seated.jpg", alt: { en: "Dr. Hoda Hatem", ar: "د. هدى حاتم" } },
    { file: "assets/hoda-sitting.jpg", alt: { en: "Dr. Hoda Hatem", ar: "د. هدى حاتم" } },
    { file: "assets/hoda-standing.jpg", alt: { en: "Dr. Hoda Hatem", ar: "د. هدى حاتم" } },
  ];
  for (const m of mediaFiles) {
    const buf = fs.readFileSync(path.join(refDir, m.file));
    const checksum = crypto.createHash("sha256").update(buf).digest("hex");
    const ext = path.extname(m.file);
    const r2Key = `media/${checksum.slice(0, 16)}${ext}`;
    const meta = await sharp(buf).metadata();
    const row = await ensure(s.media, "media", eq(s.media.checksum, checksum), {
      r2Key, bucket: "public", mime: ext === ".png" ? "image/png" : "image/jpeg", bytes: buf.length,
      width: meta.width!, height: meta.height!, checksum,
    });
    await children(row.created, s.mediaTranslation, "media_translation", (["ar", "en"] as const).map((locale) => ({ mediaId: row.id, locale, alt: m.alt[locale] })));
    if (storage && !report && !(await storage.exists("media-public", r2Key))) await storage.put("media-public", r2Key, buf, ext === ".png" ? "image/png" : "image/jpeg");
    mediaIds[path.basename(m.file, ext)] = row.id;
  }

  /* ---------------- person */
  const drHoda = await ensure(s.person, "person", eq(s.person.key, "dr-hoda-hatem"), { key: "dr-hoda-hatem", isPrimary: true, imageId: mediaIds["website2"] });
  await children(drHoda.created, s.personTranslation, "person_translation", (["ar", "en"] as const).map((locale) => ({
    personId: drHoda.id, locale, slug: "dr-hoda-hatem",
    name: content.sections.about.signName[locale],
    jobTitle: content.sections.footer.brandText[locale],
    signatureTitle: content.sections.about.signTitle[locale],
    shortBio: content.sections.about.lead[locale],
  })));

  /* ---------------- clinics */
  const clinicIds: Record<string, string> = {};
  const clinicSlugs: Record<string, string> = { tanta: "tanta", zagazig: "zagazig", cairo: "cairo-cms-mall" };
  for (const [i, card] of (content.clinics.cards as { key: string; name: L; description: L; daysLabel: L; hoursLabel: L; mapHref: string }[]).entries()) {
    const sched = content.clinics.schedule[card.key];
    const booking = (content.clinics.booking as { value: string; subLabel: L | null }[]).find((b) => b.value === card.key);
    const row = await ensure(s.clinic, "clinic", eq(s.clinic.key, card.key), {
      key: card.key, sort: i, mapQuery: sched.q, mapUrl: card.mapHref, status: "published",
    });
    clinicIds[card.key] = row.id;
    await children(row.created, s.clinicTranslation, "clinic_translation", (["ar", "en"] as const).map((locale) => ({
      clinicId: row.id, locale, slug: clinicSlugs[card.key], name: content.clinics.names[card.key][locale],
      shortName: card.name[locale], subLabel: booking?.subLabel?.[locale] ?? null, description: card.description[locale],
      daysLabel: card.daysLabel[locale], hoursLabel: card.hoursLabel[locale],
    })));
    const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
    // Closing time default: last reference slot + 1 hour (deferred decision D-17, editable).
    await children(row.created, s.clinicHours, "clinic_hours", (sched.dow as number[]).map((weekday) => ({ clinicId: row.id, weekday, opensAt: hh(sched.from), closesAt: hh(sched.to + 1) })));
  }

  /* ---------------- health conditions */
  const chronic = new Set(["heart", "bp", "diabetes", "thyroid"]);
  for (const [i, c] of (content.booking.health.conditions as { key: string; label: L }[]).entries()) {
    await ensure(s.healthCondition, "health_condition", eq(s.healthCondition.key, c.key), {
      key: c.key, sort: i, label: c.label, isChronic: chronic.has(c.key), isPregnancy: c.key === "preg", isExclusive: c.key === "none",
    });
  }

  /* ---------------- techniques */
  const order = ["shot", "plus", "less", "fit", "tide"] as const;
  const techIds: Record<string, string> = {};
  const brand = (k: string) => `Elite ${k === "tide" ? "TIDE" : k[0]!.toUpperCase() + k.slice(1)}`;
  const serviceTypes: Record<string, string> = {
    shot: "Non-surgical appetite-led weight loss",
    plus: "Advanced non-surgical weight management",
    less: "Carefully calibrated non-surgical weight loss",
    fit: "Non-surgical weight loss and body contouring",
    tide: "Peptide-based weight management",
  };
  for (const [i, key] of order.entries()) {
    const name = brand(key);
    const cmp = (content.techniques.compareRows as { brandName: string; label: L; bestSuitedFor: L; goal: L; intensity: number; bodyContouring: boolean; chronic: string }[]).find((r) => r.brandName === name)!;
    const row = (content.techniques.indexRows as { brandName: string; tag: L; description: L; bullets: L[] }[]).find((r) => r.brandName === name);
    const booking = (content.techniques.booking as { value: string; subtitle: L | null }[]).find((b) => b.value === key)!;
    const t = await ensure(s.technique, "technique", eq(s.technique.key, key), {
      key, brandName: name, isCore: key === "shot", intensity: cmp.intensity, bodyContouring: cmp.bodyContouring,
      chronicConditions: cmp.chronic, sort: i, serviceType: serviceTypes[key], status: "published",
      heroMediaId: key === "shot" ? mediaIds["website3"] : null,
    });
    techIds[key] = t.id;
    await children(t.created, s.techniqueTranslation, "technique_translation", (["ar", "en"] as const).map((locale) => ({
      techniqueId: t.id, locale, slug: `elite-${key}`, name: content.techniques.names[key][locale],
      tag: (row?.tag ?? cmp.label)[locale], label: cmp.label[locale], bookingSubtitle: booking.subtitle![locale],
      description: (row?.description ?? content.sections.shot.lead)[locale],
      bullets: (row?.bullets ?? []).map((b) => b[locale]),
      bestSuitedFor: cmp.bestSuitedFor[locale], goal: cmp.goal[locale],
      lead: key === "shot" ? content.sections.shot.lead[locale] : null,
    })));
    if (key === "shot") {
      await children(t.created, s.techniqueHighlight, "technique_highlight", (content.techniques.shotHighlights as { title: L; text: L }[]).map((h, sort) => ({ techniqueId: t.id, sort, title: h.title, text: h.text })));
    }
  }
  if (inserted["technique"] === order.length && !report) {
    await db.insert(s.techniqueRelation).values([
      { techniqueId: techIds.plus!, relatedId: techIds.shot!, kind: "builds_on" },
      { techniqueId: techIds.tide!, relatedId: techIds.shot!, kind: "builds_on" },
      ...order.flatMap((a) => order.filter((b) => b !== a).map((b) => ({ techniqueId: techIds[a]!, relatedId: techIds[b]!, kind: "sibling" as const }))),
    ]);
    await db.insert(s.techniqueCondition).values(["heart", "bp", "diabetes"].map((conditionKey) => ({ techniqueId: techIds.less!, conditionKey })));
  }

  /* ---------------- quiz (reference rules, plan 1.9) */
  const quizExists = (await db.select().from(s.quizQuestion).limit(1)).length > 0;
  if (!quizExists) {
    inserted["quiz"] = 1;
    if (report) log("would insert quiz (5 questions, outcomes, 4 rules, default)");
    else {
      const qIds: string[] = [], oIds: string[][] = [];
      for (const [qi, q] of (content.quiz.questions as { text: L; options: L[] }[]).entries()) {
        const qid = uuidv7(); qIds.push(qid);
        await db.insert(s.quizQuestion).values({ id: qid, sort: qi, text: q.text });
        const opts = q.options.map((label, sort) => ({ id: uuidv7(), questionId: qid, sort, label }));
        oIds.push(opts.map((o) => o.id));
        await db.insert(s.quizOption).values(opts);
      }
      const outcomeIds: Record<string, string> = {};
      for (const key of order) {
        const o = content.quiz.outcomes[key];
        outcomeIds[key] = uuidv7();
        await db.insert(s.quizOutcome).values({ id: outcomeIds[key], techniqueId: techIds[key]!, promise: o.promise, why: o.why });
      }
      const rules: { outcome: string; match: "all" | "any"; conds: [number, number][] }[] = [
        { outcome: "less", match: "any", conds: [[0, 2], [1, 1]] },
        { outcome: "fit", match: "all", conds: [[2, 1]] },
        { outcome: "tide", match: "all", conds: [[3, 1], [4, 1]] },
        { outcome: "plus", match: "all", conds: [[3, 1]] },
      ];
      for (const [priority, r] of rules.entries()) {
        const rid = uuidv7();
        await db.insert(s.quizRule).values({ id: rid, priority, outcomeId: outcomeIds[r.outcome]!, match: r.match });
        await db.insert(s.quizRuleCondition).values(r.conds.map(([q, o]) => ({ ruleId: rid, questionId: qIds[q]!, optionIds: [oIds[q]![o]!] })));
      }
      await db.insert(s.quizSetting).values({ key: "default", defaultOutcomeId: outcomeIds.shot! });
    }
  }

  /* ---------------- process steps */
  const steps = content.processSteps as { numberLabel: L; title: L; body: L; bullets: L[]; image: string; objectPosition: string }[];
  for (const [sort, st] of steps.entries()) {
    await ensure(s.processStep, "process_step", eq(s.processStep.sort, sort), {
      sort, numberLabel: st.numberLabel, title: st.title, body: st.body, bullets: st.bullets,
      mediaId: mediaIds[path.basename(st.image, ".png")], objectPosition: st.objectPosition,
    });
  }

  /* ---------------- testimonials (samples: published so the homepage matches the reference; flagged) */
  for (const [sort, tm] of (content.testimonials as { quote: L; displayName: L; technique: string }[]).entries()) {
    await ensure(s.testimonial, "testimonial", and(eq(s.testimonial.sort, sort), eq(s.testimonial.isSample, true))!, {
      sort, quote: tm.quote, displayName: tm.displayName, isSample: true, showOnHome: true, status: "published",
      techniqueId: techIds[order.find((k) => brand(k) === tm.technique)!],
    });
  }

  /* ---------------- journal */
  const catIds: Record<string, string> = {};
  const catSlug: Record<string, string> = { appetite: "appetite", techniques: "elite-techniques", life: "everyday-life" };
  for (const [sort, c] of (content.categories as { key: string; name: L }[]).entries()) {
    const row = await ensure(s.articleCategory, "article_category", eq(s.articleCategory.key, c.key), { key: c.key, sort });
    catIds[c.key] = row.id;
    await children(row.created, s.articleCategoryTranslation, "article_category_translation", (["ar", "en"] as const).map((locale) => ({ categoryId: row.id, locale, slug: catSlug[c.key], name: c.name[locale] })));
  }
  for (const a of content.articles as { category: string; featured: boolean; title: L; excerptPair: L | null; readingMinutes: number; cover: string | null }[]) {
    const slug = slugify(a.title.en);
    const existing = await db.select({ id: s.articleTranslation.articleId }).from(s.articleTranslation).where(and(eq(s.articleTranslation.locale, "en"), eq(s.articleTranslation.slug, slug))).limit(1);
    if (existing[0]) continue;
    inserted["article"] = (inserted["article"] ?? 0) + 1;
    if (report) { log(`would insert article ${slug}`); continue; }
    const id = uuidv7();
    await db.insert(s.article).values({ id, authorId: drHoda.id, categoryId: catIds[a.category]!, featured: a.featured, isSample: true, coverMediaId: a.cover ? mediaIds[path.basename(a.cover, ".png")] : null });
    await db.insert(s.articleTranslation).values((["ar", "en"] as const).map((locale) => ({
      articleId: id, locale, slug, title: a.title[locale], excerpt: a.excerptPair?.[locale] ?? null,
      readingMinutes: a.readingMinutes, status: "published" as const, publishedAt: new Date("2026-10-01T09:00:00Z"),
      noindex: true, // sample articles have no body yet: never indexed (plan 15.2 D-6/Q-content)
    })));
  }

  /* ---------------- FAQs */
  const general = await ensure(s.faqCategory, "faq_category", eq(s.faqCategory.key, "first-visit"), { key: "first-visit", sort: 0, name: content.sections.faq.h2 });
  for (const [sort, f] of (content.faqs as { question: L; answer: L }[]).entries()) {
    const slug = slugify(f.question.en);
    const existing = await db.select({ id: s.faqTranslation.faqId }).from(s.faqTranslation).where(and(eq(s.faqTranslation.locale, "en"), eq(s.faqTranslation.slug, slug))).limit(1);
    if (existing[0]) continue;
    inserted["faq"] = (inserted["faq"] ?? 0) + 1;
    if (report) { log(`would insert faq ${slug}`); continue; }
    const id = uuidv7();
    await db.insert(s.faq).values({ id, categoryId: general.id, sort, showOnHome: true, primaryPage: "hub" });
    await db.insert(s.faqTranslation).values((["ar", "en"] as const).map((locale) => ({ faqId: id, locale, slug, question: f.question[locale], shortAnswer: f.answer[locale], status: "published" as const })));
  }

  /* ---------------- homepage sections (16, reference order) */
  const sec = content.sections;
  const home = await ensure(s.page, "page", eq(s.page.key, "home"), { key: "home", status: "published" });
  // Reference <title> and meta description; the Arabic description is new copy (owner review).
  const homeMeta: Record<"ar" | "en", { title: string; description: string }> = {
    en: { title: "Dr. Hoda Hatem", description: "Dr. Hoda Hatem, nutrition and weight-management specialist and creator of the non-surgical Elite techniques. Clinics in Tanta, Zagazig and Cairo (CMS Mall)." },
    ar: { title: "د. هدى حاتم", description: "د. هدى حاتم، أخصائية تغذية وعلاج سمنة وصاحبة تقنيات إيليت غير الجراحية. عيادات في طنطا والزقازيق والقاهرة (سي إم إس مول)." },
  };
  await children(home.created, s.pageTranslation, "page_translation", (["ar", "en"] as const).map((locale) => ({ pageId: home.id, locale, slug: "", title: homeMeta[locale].title, metaTitle: homeMeta[locale].title, metaDescription: homeMeta[locale].description })));

  /* ---------------- inner pages (Phase 3). Titles and descriptions reuse reference strings. */
  const navLabel = (anchor: string) => (content.navItems as { anchor: string; label: L }[]).concat(content.mobileItems).find((n: { anchor: string }) => n.anchor === anchor)!.label;
  const exploreLabel = (anchor: string) => (content.sections.footer.explore as { anchor: string; label: L }[]).find((n) => n.anchor === anchor)!.label;
  const join = (...parts: L[]) => ({ en: parts.map((x) => x.en).join(" "), ar: parts.map((x) => x.ar).join(" ") });
  const bookingFaq = (content.faqs as { question: L; answer: L }[]).at(-1)!.answer;
  const innerPages: { key: string; slug: string; title: L; description: L; noindex?: boolean; body?: unknown }[] = [
    { key: "techniques", slug: "techniques", title: content.sections.footer.columns[0], description: join(content.sections.index.h2, content.sections.index.note) },
    { key: "clinics", slug: "clinics", title: navLabel("#c1-clinics"), description: join(content.sections.clinics.h2, bookingFaq) },
    { key: "journal", slug: "journal", title: navLabel("#c1-journal"), description: join(content.sections.journal.h2, content.sections.footer.newsletter.text) },
    { key: "faq", slug: "faq", title: exploreLabel("#c1-faq"), description: join(content.sections.faq.h2, content.sections.index.note) },
    {
      key: "privacy", slug: "privacy", title: content.sections.footer.privacy, noindex: true,
      // Placeholder until the owner provides the policy (kept noindex). New copy, owner review.
      description: { en: "Privacy policy of Dr. Hoda Hatem's clinics.", ar: "سياسة الخصوصية لعيادات د. هدى حاتم." },
      body: {
        en: ["This page will hold the privacy policy of Dr. Hoda Hatem's clinics. The final text is being prepared."],
        ar: ["هتحتوي الصفحة دي على سياسة الخصوصية لعيادات د. هدى حاتم. النص النهائي قيد التجهيز."],
      },
    },
  ];
  // Phase 4 pages (v0.5 decision 4: About, Process, Results share the homepage content). Titles and
  // descriptions reuse reference strings; nothing new except where noted in D-21.
  const stripDot = (x: L) => ({ en: x.en.replace(/\.$/, ""), ar: x.ar.replace(/\.$/, "") });
  innerPages.push(
    { key: "about", slug: "about", title: navLabel("#c1-about"), description: content.sections.about.lead },
    { key: "process", slug: "process", title: navLabel("#c1-process"), description: content.sections.process.intro },
    { key: "results", slug: "results", title: navLabel("#c1-results"), description: join(content.sections.results.h2, content.sections.results.caption) },
    { key: "book", slug: "book", title: content.sections.nav.book, description: bookingFaq },
    { key: "compare", slug: "compare", title: content.sections.compare.h2, description: content.sections.compare.foot },
    { key: "quiz", slug: "which-elite-suits-me", title: content.sections.quiz.h2, description: content.sections.quiz.intro },
    {
      key: "medical-disclaimer", slug: "medical-disclaimer", title: stripDot(content.sections.footer.disclaimer.label), description: content.sections.footer.disclaimer.text,
      body: { en: [content.sections.footer.disclaimer.text.en], ar: [content.sections.footer.disclaimer.text.ar] },
    },
  );
  for (const pg of innerPages) {
    const row = await ensure(s.page, "page", eq(s.page.key, pg.key), { key: pg.key, status: "published" });
    await children(row.created, s.pageTranslation, "page_translation", (["ar", "en"] as const).map((locale) => ({
      pageId: row.id, locale, slug: pg.slug, title: pg.title[locale], metaTitle: pg.title[locale], metaDescription: pg.description[locale],
      noindex: pg.noindex ?? false, body: pg.body ? { paragraphs: (pg.body as Record<string, string[]>)[locale] } : null,
    })));
  }
  const sectionRows: [string, unknown][] = [
    ["hero", { ...sec.hero, imageId: mediaIds["website1"], markImageId: mediaIds["logo-mark"] }],
    ["creds", sec.creds],
    ["about", { ...sec.about, portraitId: mediaIds["website2"], signImageId: mediaIds["logo-mark"] }],
    ["philosophy", sec.philosophy],
    ["difference", sec.difference],
    ["shot", { ...sec.shot, imageId: mediaIds["website3"] }],
    ["index", sec.index],
    ["compare", sec.compare],
    ["quiz", { ...sec.quiz, markImageId: mediaIds["logo-mark-sand"] }],
    ["process", sec.process],
    ["results", sec.results],
    ["clinics", sec.clinics],
    ["journal", sec.journal],
    ["faq", sec.faq],
    ["closing", { ...sec.closing, faceImageId: mediaIds["website1"] }],
    ["footer", { ...sec.footer, logoId: mediaIds["logo-sand"], clinicDays: Object.fromEntries((content.clinics.footer as { key: string; days: L }[]).map((c) => [c.key, c.days])) }],
  ];
  await children(home.created, s.pageSection, "page_section", sectionRows.map(([type, c], sort) => ({ pageId: home.id, type, sort, content: c })));

  /* ---------------- navigation (decision 6: header links go to dedicated pages) */
  const navExists = (await db.select().from(s.navItem).limit(1)).length > 0;
  if (!navExists) {
    const pageFor: Record<string, string> = { "#c1-about": "about", "#c1-shot": "techniques", "#c1-results": "results", "#c1-journal": "journal", "#c1-clinics": "clinics", "#c1-quiz": "quiz", "#c1-process": "process", "#c1-faq": "faq" };
    const rows = [
      ...(content.navItems as { anchor: string; label: L }[]).map((n, sort) => ({ location: "header" as const, sort, label: n.label, targetType: "path" as const, targetRef: pageFor[n.anchor]! })),
      ...(content.mobileItems as { anchor: string; label: L }[]).map((n, sort) => ({ location: "mobile" as const, sort, label: n.label, targetType: "path" as const, targetRef: pageFor[n.anchor]! })),
      ...(content.sections.footer.explore as { anchor: string; label: L }[]).map((n, sort) => ({ location: "footer_explore" as const, sort, label: n.label, targetType: "path" as const, targetRef: pageFor[n.anchor]! })),
      ...order.map((k, sort) => ({ location: "footer_techniques" as const, sort, label: { en: brand(k), ar: brand(k) }, targetType: "entity" as const, targetRef: `technique:${k}` })),
    ];
    inserted["nav_item"] = rows.length;
    if (report) log(`would insert ${rows.length} nav_item`);
    else await db.insert(s.navItem).values(rows);
  }

  /* ---------------- UI strings and settings */
  const afterAssessment = (content.techniques.compareRows as { chronic: string; chronicLabel: L }[]).find((r) => r.chronic === "after_assessment")!.chronicLabel;
  const readingTime = (content.articles as { meta: L; readingMinutes: number }[])[0]!;
  const uiAll: Record<string, L> = {
    ...(content.uiStrings as Record<string, L>),
    "compare.chronic.after_assessment": afterAssessment,
    "booking.adviseName": content.techniques.names.advise,
    // Phase 3 inner pages: new copy (owner review).
    "notFound.title": { en: "Page not found", ar: "الصفحة غير موجودة" },
    "notFound.text": { en: "The page you are looking for does not exist or has moved.", ar: "الصفحة اللي بتدور عليها مش موجودة أو اتنقلت." },
    "notFound.home": { en: "Back to the homepage", ar: "الرجوع للصفحة الرئيسية" },
    "pagination.previous": { en: "Previous", ar: "السابق" },
    "pagination.next": { en: "Next", ar: "التالي" },
    "pagination.label": { en: "Pages", ar: "الصفحات" },
    "technique.others": { en: "Other Elite techniques", ar: "تقنيات إيليت الأخرى" },
    "article.comingSoon": { en: "The full article is coming soon.", ar: "المقال الكامل قريبًا." },
    // Phase 4: server answers and the newsletter double opt-in. New copy (owner review, D-21).
    "booking.error.rateLimited": { en: "We have received several requests from you. Please message us on WhatsApp or try again later.", ar: "وصلتنا كذا طلب منك. ابعتلنا على واتساب أو جرّب تاني بعد شوية." },
    "booking.error.unavailable": { en: "Sorry, we could not send your request right now. Please try again in a moment.", ar: "عذرًا، مقدرناش نبعت طلبك دلوقتي. جرّب تاني بعد لحظات." },
    // v0.6 "leave your number" (replaces the email newsletter). New copy (owner review, D-21).
    "lead.title": { en: "A call from Dr. Hoda's team", ar: "مكالمة من فريق د. هدى" },
    "lead.text": { en: "Leave your number and the clinic will call or message you.", ar: "سيب رقمك هنا، والعيادة هتكلمك أو تبعتلك رسالة على واتساب." },
    "lead.label": { en: "Phone number", ar: "رقم الموبايل" },
    "lead.submit": { en: "Send", ar: "إرسال" },
    "lead.consent": { en: "By sending, you agree to a call.", ar: "بإرسال الرقم، توافق إننا نكلمك." },
    "lead.success": { en: "Thank you. The clinic will contact you soon.", ar: "شكرًا لك، العيادة هتتواصل معاك قريب." },
    "lead.rateLimited": { en: "Thank you, we already have your number.", ar: "شكرًا لك، رقمك وصلنا بالفعل." },
    "clinic.address": { en: "Address", ar: "العنوان" },
    "clinic.profile": { en: "Google profile", ar: "صفحة جوجل" },
    // Decision 1 (v0.4): only clearly impossible numbers are blocked, with a friendly message.
    "booking.error.phoneShort": { en: "This number looks too short. Please check it, for example 0120 123 4567.", ar: "الرقم ده شكله ناقص. راجعه من فضلك، مثلًا ٠١٢٠ ١٢٣ ٤٥٦٧." },
    "booking.error.phoneLong": { en: "This number looks too long. Please check it, for example 0120 123 4567.", ar: "الرقم ده شكله زيادة. راجعه من فضلك، مثلًا ٠١٢٠ ١٢٣ ٤٥٦٧." },
    // "{category} · {minutes} min read"; minutes are rendered with Arabic-Indic digits in Arabic.
    "journal.meta": {
      en: readingTime.meta.en.replace(/^.*? · /, "{category} · ").replace(String(readingTime.readingMinutes), "{minutes}"),
      ar: readingTime.meta.ar.replace(/^.*? · /, "{category} · ").replace(/[٠-٩]+/, "{minutes}"),
    },
  };
  for (const [key, v] of Object.entries(uiAll)) {
    await ensure(s.uiString, "ui_string", eq(s.uiString.key, key), { key, ar: v.ar, en: v.en });
  }
  const settings: Record<string, unknown> = {
    contacts: { whatsappE164: null, phoneE164: null }, // reference placeholders 20XXXXXXXXXX: hidden until filled (D-6)
    socials: (content.sections.footer.socials as string[]).map((name) => ({ name, url: null })),
    copyright: content.sections.footer.copyright,
    disclaimer: content.sections.footer.disclaimer,
    booking: { horizonDays: 60, maxDays: 10, minAge: 16, maxAge: 90, consentVersion: "2026-10-13" },
    leads: { consentVersion: "2026-10-13" },
    // Staff WhatsApp messages (v0.6 decision 2, Phase 6b). New copy, owner review (D-21); editable in Settings.
    "whatsapp.templates": DEFAULT_WA_TEMPLATES,
    // Decision 7 (approved deviation): date only, so step 3 asks for a day, not a day and time.
    "booking.copy": { ...content.booking, steps: { ...content.booking.steps, date: { en: "Choose a day.", ar: "اختر اليوم." } } },
    chrome: { nav: content.sections.nav, whatsappFabLabel: content.sections.whatsappFabLabel, logoId: mediaIds["logo"], logoMarkId: mediaIds["logo-mark"] },
    glossary: { person: { en: "Dr. Hoda Hatem", ar: "د. هدى حاتم" }, techniques: Object.fromEntries(order.map((k) => [k, { brand: brand(k), ar: content.techniques.names[k].ar }])) },
  };
  for (const [key, value] of Object.entries(settings)) {
    await ensure(s.setting, "setting", eq(s.setting.key, key), { key, value });
  }

  return { inserted };
}
