/** One-time content update after the reference seed. Preview rolls the whole transaction back. */
import { and, eq, isNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as s from "../../src/server/db/schema";
import { uuidv7 } from "../../src/server/db/uuid";
import { loadQuiz, loadTechniques } from "../../src/server/queries";
import { allCombinations, recommend, validateQuiz } from "../../src/lib/quiz-engine";
import { techniques, questions, rules, results, sections, ui, pages, faqs } from "./elite-content";

if (!process.env.DATABASE_URL) throw Error("DATABASE_URL required");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema: s });
const apply = process.argv.includes("--apply");
const preview = new Error("Preview only");
const now = new Date();
const locales = ["ar", "en"] as const;

try {
  await db.transaction(async (tx) => {
    const current = await loadTechniques(tx, "en");
    const previous = current.find((t) => t.key === "shot")?.brandName === "Elite Shot Less";
    const hasPro = current.some((t) => t.key === "tide-pro");
    const old = await loadQuiz(tx);
    const quizOnly = hasPro && !previous;
    if (quizOnly && old.questions.length === 4 && old.questions[0]?.text.en === questions[0]!.text.en) {
      console.log("Four-question quiz already installed. No changes.");
      return;
    }
    if ((await tx.select().from(s.setting).where(eq(s.setting.key, "quiz.draft"))).length) {
      throw Error("An unpublished quiz draft exists.");
    }
    const ids = new Map(current.map((t) => [t.key, t.id]));
    const original =
      current.map((t) => t.key).join() === "shot,plus,less,fit,tide" &&
      old.questions.length === 5 &&
      old.questions[0]?.text.en === "How old are you?";
    const refresh =
      previous &&
      hasPro &&
      old.questions.length === 3 &&
      old.questions[0]?.text.en === "What would you like to track first?";
    if (quizOnly) {
      const prior = ["What’s your main goal?", "What else matters to you?"];
      if (old.questions.length !== prior.length || old.questions.some((q, i) => q.text.en !== prior[i])) {
        throw Error("Expected the two-question Elite quiz.");
      }
    } else {
      // Only replace the old reference copy. Preserve the clinic's booking preferences.
      await tx
        .update(s.processStep)
        .set({
          body: {
            en: "Dr. Hoda reviews your goals, explains the benefits and risks of each option and discusses alternatives with you.",
            ar: "تراجع د. هدى أهدافك وتشرح لك فوائد كل خيار ومخاطره وتناقش معك البدائل المتاحة.",
          },
          bullets: [
            { en: "Compare the five Elite options", ar: "مقارنة خيارات إيليت الخمسة" },
            { en: "Agree on a follow-up plan", ar: "الاتفاق على خطة للمتابعة" },
          ],
        })
        .where(sql`body->>'en' like '%from Elite Shot to Elite TIDE%'`);
      const booking = techniques.map((t) => ({ value: t.key, subtitle: t.focus, label: null }));
      await tx
        .update(s.setting)
        .set({
          value: sql`jsonb_set(value,'{techniques}',${JSON.stringify(booking)}::jsonb || jsonb_path_query_array(value,'$.techniques[*] ? (@.value == "advise")'))`,
        })
        .where(
          and(
            eq(s.setting.key, "booking.copy"),
            sql`value #>> '{techniques,0,subtitle,en}' in ('The signature technique', 'Frequent hunger or irregular meals')`,
          ),
        );
      await tx
        .update(s.setting)
        .set({ value: sql`value #- '{health,lessHint}' #- '{health,switchToLess}'` })
        .where(
          and(eq(s.setting.key, "booking.copy"), sql`value #>> '{health,switchToLess,en}' = 'Switch to Elite Less'`),
        );
      if (!original && !refresh) {
        throw Error("Expected the reference catalogue or first Elite update, without an outstanding quiz draft.");
      }
      const retired = ids.get("less");
      if (retired) {
        await tx.update(s.technique).set({ archivedAt: now }).where(eq(s.technique.id, retired));
        await tx
          .update(s.techniqueHighlight)
          .set({ archivedAt: now })
          .where(and(eq(s.techniqueHighlight.techniqueId, ids.get("shot")!), isNull(s.techniqueHighlight.archivedAt)));
        for (const locale of locales) {
          await tx
            .insert(s.redirect)
            .values({ fromPath: `/${locale}/techniques/elite-less`, toPath: `/${locale}/techniques/elite-shot` });
        }
      }
      for (const [sort, t] of techniques.entries()) {
        if (refresh && (t.key === "plus" || t.key === "fit")) continue;
        const values = {
          brandName: t.name.en,
          sort,
          bodyContouring: t.contour,
          serviceType: "Weight management consultation",
          chronicConditions: "after_assessment" as const,
        };
        const id = ids.get(t.key) ?? uuidv7();
        if (ids.has(t.key)) await tx.update(s.technique).set(values).where(eq(s.technique.id, id));
        else {
          await tx.insert(s.technique).values({ ...values, id, key: t.key, intensity: 1, status: "published" });
          for (const other of current.filter((x) => x.id !== retired)) {
            await tx.insert(s.techniqueRelation).values([
              { techniqueId: id, relatedId: other.id, kind: "sibling" },
              { techniqueId: other.id, relatedId: id, kind: "sibling" },
            ]);
          }
        }
        ids.set(t.key, id);
        for (const locale of locales) {
          const copy = {
            name: t.name[locale],
            tag: t.tag[locale],
            label: t.tag[locale],
            bookingSubtitle: t.focus[locale],
            bestSuitedFor: t.focus[locale],
            goal: t.goal[locale],
            lead: t.lead[locale],
            description: t.description[locale],
            bullets: t.bullets.map((b) => b[locale]),
            summary: t.lead[locale],
            contentUpdatedAt: now,
            metaTitle: `${t.name[locale]} | ${t.focus[locale]}`,
            metaDescription: t.lead[locale],
            reviewedAt: null,
            reviewedBy: null,
          };
          await tx
            .insert(s.techniqueTranslation)
            .values({ techniqueId: id, locale, slug: t.slug, ...copy })
            .onConflictDoUpdate({
              target: [s.techniqueTranslation.techniqueId, s.techniqueTranslation.locale],
              set: copy,
            });
        }
        await tx
          .update(s.navItem)
          .set({ sort, targetRef: `technique:${t.key}`, label: { en: t.name.en, ar: t.name.en } })
          .where(
            and(
              eq(s.navItem.location, "footer_techniques"),
              eq(s.navItem.targetRef, `technique:${original && t.key === "tide-pro" ? "less" : t.key}`),
            ),
          );
      }
      const glossary = Object.fromEntries(techniques.map((t) => [t.key, { brand: t.name.en, ar: t.name.ar }]));
      await tx
        .update(s.setting)
        .set({ value: sql`jsonb_set(value,'{techniques}',${JSON.stringify(glossary)}::jsonb)` })
        .where(eq(s.setting.key, "glossary"));
    }
    const [home] = await tx.select().from(s.page).where(eq(s.page.key, "home"));
    for (const [type, patch] of Object.entries(sections)) {
      if (!original && type !== "quiz") continue;
      await tx
        .update(s.pageSection)
        .set({ content: sql`content || ${JSON.stringify(patch)}::jsonb` })
        .where(and(eq(s.pageSection.pageId, home!.id), eq(s.pageSection.type, type as keyof typeof sections)));
    }
    if (!quizOnly) {
      for (const [key, copy] of Object.entries(ui))
        await tx.update(s.uiString).set(copy).where(eq(s.uiString.key, key));
      await tx.update(s.navItem).set({ label: pages.quiz[0] }).where(eq(s.navItem.targetRef, "quiz"));
    }
    for (const locale of locales) {
      for (const [key, [title, desc]] of Object.entries(pages)) {
        if (quizOnly && key !== "quiz") continue;
        await tx
          .update(s.pageTranslation)
          .set({ title: title[locale], metaTitle: title[locale], metaDescription: desc[locale], contentUpdatedAt: now })
          .where(
            and(
              eq(s.pageTranslation.locale, locale),
              eq(s.pageTranslation.pageId, tx.select({ id: s.page.id }).from(s.page).where(eq(s.page.key, key))),
            ),
          );
      }
      if (quizOnly) continue;
      for (const [slug, [q, a]] of Object.entries(faqs)) {
        if (refresh && slug !== "what-exactly-is-elite-shot") continue;
        await tx
          .update(s.faqTranslation)
          .set({ question: q[locale], shortAnswer: a[locale], contentUpdatedAt: now })
          .where(and(eq(s.faqTranslation.locale, locale), eq(s.faqTranslation.slug, slug)));
      }
      await tx
        .update(s.articleTranslation)
        .set({
          title: locale === "en" ? "Elite Less and appetite management" : "إيليت ليس وتنظيم الشهية",
          contentUpdatedAt: now,
        })
        .where(
          and(
            eq(s.articleTranslation.locale, locale),
            eq(s.articleTranslation.slug, "elite-shot-explained-in-plain-words"),
          ),
        );
    }

    // Archive the old quiz as a unit so no condition can refer to a repurposed answer.
    for (const table of [s.quizRule, s.quizQuestion, s.quizOption, s.quizOutcome]) {
      await tx.update(table).set({ archivedAt: now }).where(isNull(table.archivedAt));
    }
    const qids = questions.map(() => uuidv7());
    const options = questions.map((q) => q.options.map(() => uuidv7()));
    for (const [sort, q] of questions.entries()) {
      const id = qids[sort]!;
      await tx.insert(s.quizQuestion).values({ id, sort, text: q.text });
      await tx
        .insert(s.quizOption)
        .values(q.options.map((label, i) => ({ id: options[sort]![i]!, questionId: id, sort: i, label })));
    }
    const outcomes = new Map(techniques.map((t) => [t.key, uuidv7()]));
    for (const t of techniques) {
      await tx
        .insert(s.quizOutcome)
        .values({ id: outcomes.get(t.key)!, techniqueId: ids.get(t.key)!, promise: results[t.key], why: t.ask });
    }
    for (const [priority, r] of rules.entries()) {
      const id = uuidv7();
      await tx.insert(s.quizRule).values({ id, priority, outcomeId: outcomes.get(r.key)!, match: "all" });
      await tx
        .insert(s.quizRuleCondition)
        .values(r.answers.map(([q, o]) => ({ ruleId: id, questionId: qids[q]!, optionIds: [options[q]![o]!] })));
    }
    await tx
      .update(s.quizSetting)
      .set({ defaultOutcomeId: outcomes.get("shot")! })
      .where(eq(s.quizSetting.key, "default"));
    const quiz = await loadQuiz(tx);
    const problems = validateQuiz(quiz.definition, Object.keys(quiz.outcomes));
    const combinations = allCombinations(quiz.definition);
    const reached = new Set(
      combinations.map((a) => quiz.outcomes[recommend(quiz.definition, a).outcomeId]!.techniqueKey),
    );
    if (problems.length || techniques.some((t) => !reached.has(t.key)))
      throw Error(problems.join() || "Missing quiz outcome");
    for (const locale of locales) {
      const rows = await loadTechniques(tx, locale);
      if (rows.map((r) => r.name).join() !== techniques.map((t) => t.name[locale]).join())
        throw Error("Unexpected catalogue");
    }
    console.log(combinations.length, "answer combinations verified", [...reached]);
    if (!apply) throw preview;
  });
} catch (error) {
  if (error !== preview) throw error;
  console.log("Preview rolled back. Use --apply to save.");
} finally {
  await pool.end();
}
