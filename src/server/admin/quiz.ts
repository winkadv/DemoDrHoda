import { randomUUID } from "node:crypto";
import { and, asc, eq, isNull } from "drizzle-orm";
import * as s from "@/server/db/schema";
import type { Db } from "@/server/queries";
import { can, type Principal } from "@/server/rbac/principal";
import { audit } from "@/server/auth/accounts";
import { allCombinations, recommend, validateQuiz, type QuizDefinition } from "@/lib/quiz-engine";
import { uuidv7 } from "@/server/db/uuid";

/**
 * Quiz editor (plan 9.4, Phase 6d). Staff edit a DRAFT (setting "quiz.draft"); visitors keep the
 * published quiz until someone with quiz.publish publishes. Publishing validates the rules, updates
 * the live tables (new rows inserted, removed ones archived, nothing deleted) and keeps a revision.
 */
type L = { ar: string; en: string };
export interface DraftOption { id: string; label: L; archived?: boolean }
export interface DraftQuestion { id: string; text: L; archived?: boolean; options: DraftOption[] }
export interface DraftOutcome { id: string; techniqueId: string; promise: L; why: L }
export interface DraftRule { id: string; outcomeId: string; match: "all" | "any"; conditions: { questionId: string; optionIds: string[] }[] }
export interface QuizDraft { questions: DraftQuestion[]; outcomes: DraftOutcome[]; rules: DraftRule[]; defaultOutcomeId: string }

const DRAFT_KEY = "quiz.draft";
/** Stored when there is no draft (the row is kept; setting values cannot be null). */
const CLEARED = { cleared: true };
export const newId = () => `new-${randomUUID()}`;
const isNew = (id: string) => id.startsWith("new-");

export async function liveDraft(db: Db): Promise<QuizDraft> {
  const questions = await db.select().from(s.quizQuestion).where(isNull(s.quizQuestion.archivedAt)).orderBy(asc(s.quizQuestion.sort));
  const options = await db.select().from(s.quizOption).where(isNull(s.quizOption.archivedAt)).orderBy(asc(s.quizOption.sort));
  const outcomes = await db.select().from(s.quizOutcome).where(isNull(s.quizOutcome.archivedAt));
  const rules = await db.select().from(s.quizRule).where(isNull(s.quizRule.archivedAt)).orderBy(asc(s.quizRule.priority));
  const conditions = await db.select().from(s.quizRuleCondition);
  const [setting] = await db.select().from(s.quizSetting).where(eq(s.quizSetting.key, "default"));
  return {
    questions: questions.map((q) => ({ id: q.id, text: q.text, options: options.filter((o) => o.questionId === q.id).map((o) => ({ id: o.id, label: o.label })) })),
    outcomes: outcomes.map((o) => ({ id: o.id, techniqueId: o.techniqueId, promise: o.promise, why: o.why })),
    rules: rules.map((r) => ({ id: r.id, outcomeId: r.outcomeId, match: r.match, conditions: conditions.filter((c) => c.ruleId === r.id).map((c) => ({ questionId: c.questionId, optionIds: c.optionIds })) })),
    defaultOutcomeId: setting!.defaultOutcomeId,
  };
}

export async function getDraft(db: Db): Promise<{ draft: QuizDraft; unpublished: boolean }> {
  const [row] = await db.select().from(s.setting).where(eq(s.setting.key, DRAFT_KEY));
  if ((row?.value as QuizDraft | null)?.questions) return { draft: row!.value as QuizDraft, unpublished: true };
  return { draft: await liveDraft(db), unpublished: false };
}

/** The engine view of a draft: archived questions and answers are left out. */
export function toDefinition(d: QuizDraft): QuizDefinition {
  return {
    questions: d.questions.map((q) => ({ id: q.id, archived: !!q.archived, options: q.options.filter((o) => !o.archived).map((o) => ({ id: o.id })) })),
    rules: d.rules.map((r) => ({ id: r.id, outcomeId: r.outcomeId, match: r.match, conditions: r.conditions })),
    defaultOutcomeId: d.defaultOutcomeId,
  };
}

export function problemsOf(d: QuizDraft): string[] {
  const out = validateQuiz(toDefinition(d), d.outcomes.map((o) => o.id));
  for (const q of d.questions.filter((x) => !x.archived)) {
    if (!q.text.ar.trim() || !q.text.en.trim()) out.push("A question has no text.");
    if (q.options.filter((o) => !o.archived).length < 2) out.push("Every question needs at least two answers.");
    for (const o of q.options.filter((x) => !x.archived)) if (!o.label.ar.trim() || !o.label.en.trim()) out.push("An answer has no text.");
  }
  if (!d.questions.some((q) => !q.archived)) out.push("The quiz needs at least one question.");
  return [...new Set(out)];
}

/** "Check all combinations": every answer path and what it recommends (48 rows with the seed). */
export function combinationTable(d: QuizDraft) {
  const def = toDefinition(d);
  return allCombinations(def).map((answers) => ({ answers, ...recommend(def, answers) }));
}

export type DraftResult = { ok: true; problems: string[] } | { ok: false; error: string };

export async function saveDraft(db: Db, p: Principal, draft: QuizDraft): Promise<DraftResult> {
  if (!can(p, "quiz.edit")) return { ok: false, error: "notFound" };
  const updated = await db.update(s.setting).set({ value: draft }).where(eq(s.setting.key, DRAFT_KEY)).returning({ key: s.setting.key });
  if (!updated.length) await db.insert(s.setting).values({ key: DRAFT_KEY, value: draft });
  await audit(db, { actorId: p.userId, action: "quiz.draft_saved", entityType: "quiz" });
  return { ok: true, problems: problemsOf(draft) };
}

/** Throws away the draft (the setting row is kept with a "cleared" value; nothing is deleted). */
export async function discardDraft(db: Db, p: Principal): Promise<DraftResult> {
  if (!can(p, "quiz.edit")) return { ok: false, error: "notFound" };
  await db.update(s.setting).set({ value: CLEARED }).where(eq(s.setting.key, DRAFT_KEY));
  await audit(db, { actorId: p.userId, action: "quiz.draft_discarded", entityType: "quiz" });
  return { ok: true, problems: [] };
}

export async function publishDraft(db: Db, p: Principal, now = new Date()): Promise<DraftResult> {
  if (!can(p, "quiz.publish")) return { ok: false, error: "notFound" };
  const { draft, unpublished } = await getDraft(db);
  if (!unpublished) return { ok: false, error: "nothingToPublish" };
  const problems = problemsOf(draft);
  if (problems.length) return { ok: false, error: "invalid" };
  const ids = new Map<string, string>(); // draft id > table id
  const real = (id: string) => ids.get(id) ?? id;
  await db.transaction(async (tx) => {
    for (const [qi, q] of draft.questions.entries()) {
      if (isNew(q.id)) {
        if (q.archived) continue;
        const id = uuidv7();
        ids.set(q.id, id);
        await tx.insert(s.quizQuestion).values({ id, sort: qi, text: q.text });
      } else {
        await tx.update(s.quizQuestion).set({ sort: qi, text: q.text, ...(q.archived ? { archivedAt: now, archivedBy: p.userId } : {}) }).where(eq(s.quizQuestion.id, q.id));
      }
      for (const [oi, o] of q.options.entries()) {
        if (isNew(o.id)) {
          if (o.archived || q.archived) continue;
          const id = uuidv7();
          ids.set(o.id, id);
          await tx.insert(s.quizOption).values({ id, questionId: real(q.id), sort: oi, label: o.label });
        } else {
          await tx.update(s.quizOption).set({ sort: oi, label: o.label, ...(o.archived || q.archived ? { archivedAt: now, archivedBy: p.userId } : {}) }).where(eq(s.quizOption.id, o.id));
        }
      }
    }
    for (const o of draft.outcomes) await tx.update(s.quizOutcome).set({ promise: o.promise, why: o.why }).where(eq(s.quizOutcome.id, o.id));
    // Rules are replaced as a set: the previous ones are archived (kept), the draft's are inserted in order.
    await tx.update(s.quizRule).set({ archivedAt: now, archivedBy: p.userId }).where(isNull(s.quizRule.archivedAt));
    for (const [ri, r] of draft.rules.entries()) {
      const id = uuidv7();
      await tx.insert(s.quizRule).values({ id, priority: ri, outcomeId: r.outcomeId, match: r.match });
      if (r.conditions.length) await tx.insert(s.quizRuleCondition).values(r.conditions.map((c) => ({ ruleId: id, questionId: real(c.questionId), optionIds: c.optionIds.map(real) })));
    }
    await tx.update(s.quizSetting).set({ defaultOutcomeId: draft.defaultOutcomeId }).where(eq(s.quizSetting.key, "default"));
    await tx.insert(s.revision).values({ entityType: "quiz", entityId: "quiz", snapshot: draft, authorId: p.userId });
    await tx.update(s.setting).set({ value: CLEARED }).where(eq(s.setting.key, DRAFT_KEY));
  });
  await audit(db, { actorId: p.userId, action: "quiz.published", entityType: "quiz" });
  return { ok: true, problems: [] };
}

/* ------------------------------------------------------------------ draft edits (pure) */

export function setTexts(d: QuizDraft, form: Record<string, string>): QuizDraft {
  const pick = (k: string, old: string) => (k in form ? form[k]!.trim().slice(0, 300) : old);
  return {
    ...d,
    questions: d.questions.map((q) => ({
      ...q,
      text: { ar: pick(`q:${q.id}:ar`, q.text.ar), en: pick(`q:${q.id}:en`, q.text.en) },
      archived: `q:${q.id}:archived` in form ? form[`q:${q.id}:archived`] === "on" : q.archived,
      options: q.options.map((o) => ({ ...o, label: { ar: pick(`o:${o.id}:ar`, o.label.ar), en: pick(`o:${o.id}:en`, o.label.en) }, archived: `o:${o.id}:archived` in form ? form[`o:${o.id}:archived`] === "on" : o.archived })),
    })),
    outcomes: d.outcomes.map((o) => ({ ...o, promise: { ar: pick(`p:${o.id}:ar`, o.promise.ar), en: pick(`p:${o.id}:en`, o.promise.en) }, why: { ar: pick(`w:${o.id}:ar`, o.why.ar), en: pick(`w:${o.id}:en`, o.why.en) } })),
  };
}

export const addQuestion = (d: QuizDraft, text: L, answers: L[]): QuizDraft => ({ ...d, questions: [...d.questions, { id: newId(), text, options: answers.map((label) => ({ id: newId(), label })) }] });
/**
 * Why a new question or answer cannot be added, or null. The form inputs are `required`, but this is
 * the real check: a blank entry would reach the published quiz as an empty choice.
 */
export function newEntryError(d: QuizDraft, op: "addOption" | "addQuestion", label: L, questionId: string, answers: L[]): "emptyLabel" | "noAnswers" | "notFound" | null {
  if (!label.ar || !label.en) return "emptyLabel";
  if (op === "addOption" && !d.questions.some((q) => q.id === questionId && !q.archived)) return "notFound";
  if (op === "addQuestion" && !answers.length) return "noAnswers";
  return null;
}

export const addOption = (d: QuizDraft, questionId: string, label: L): QuizDraft => ({ ...d, questions: d.questions.map((q) => (q.id === questionId ? { ...q, options: [...q.options, { id: newId(), label }] } : q)) });

export function setRule(d: QuizDraft, rule: DraftRule): QuizDraft {
  const exists = d.rules.some((r) => r.id === rule.id);
  return { ...d, rules: exists ? d.rules.map((r) => (r.id === rule.id ? rule : r)) : [...d.rules, rule] };
}
export const removeRule = (d: QuizDraft, id: string): QuizDraft => ({ ...d, rules: d.rules.filter((r) => r.id !== id) });
export function moveRule(d: QuizDraft, id: string, dir: -1 | 1): QuizDraft {
  const i = d.rules.findIndex((r) => r.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= d.rules.length) return d;
  const rules = [...d.rules];
  [rules[i], rules[j]] = [rules[j]!, rules[i]!];
  return { ...d, rules };
}
export const setDefault = (d: QuizDraft, outcomeId: string): QuizDraft => (d.outcomes.some((o) => o.id === outcomeId) ? { ...d, defaultOutcomeId: outcomeId } : d);

export async function techniqueNames(db: Db) {
  const rows = await db.select({ id: s.technique.id, brandName: s.technique.brandName }).from(s.technique).where(and(isNull(s.technique.archivedAt)));
  return Object.fromEntries(rows.map((r) => [r.id, r.brandName]));
}
