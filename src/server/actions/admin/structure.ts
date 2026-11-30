"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { loadPrincipal } from "@/server/rbac/principal";
import { saveSection } from "@/server/admin/sections";
import { assignBooking, assignLead, saveNavItem, saveProcessStep, saveRedirect, saveTechnique, setRedirectArchived, TECHNIQUE_FIELDS, type TechniqueSide } from "@/server/admin/structure";
import { addOption, addQuestion, discardDraft, getDraft, moveRule, newEntryError, newId, publishDraft, removeRule, saveDraft, setDefault, setRule, setTexts, type QuizDraft } from "@/server/admin/quiz";
import { applyChange } from "@/server/revalidate/apply";
import type { FormState } from "./session";

/** Phase 6d actions. Each authorizes first; the data layer re-checks. */
const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const entries = (f: FormData) => Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === "string") as [string, string][]);

export async function sectionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("page.edit");
  const edits = Object.fromEntries(Object.entries(entries(f)).filter(([k]) => k.startsWith("f:")).map(([k, v]) => [k.slice(2), v]));
  const res = await saveSection(db(), p, str(f, "id"), edits);
  if (!res.ok) return { error: res.error };
  applyChange(res.change);
  revalidatePath("/admin/sections");
  return { ok: true };
}

export async function techniqueAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("technique.edit");
  const side = (l: "ar" | "en") => ({ ...Object.fromEntries(TECHNIQUE_FIELDS.map((k) => [k, str(f, `${l}.${k}`)])), bullets: str(f, `${l}.bullets`) }) as TechniqueSide;
  const res = await saveTechnique(db(), p, str(f, "id"), { ar: side("ar"), en: side("en"), intensity: Number(str(f, "intensity")) });
  if (!res.ok) return { error: res.error };
  applyChange(res.change);
  revalidatePath(`/admin/techniques/${str(f, "id")}`);
  return { ok: true };
}

export async function processAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("process.edit");
  const L = (k: string) => ({ ar: str(f, `${k}.ar`), en: str(f, `${k}.en`) });
  const res = await saveProcessStep(db(), p, str(f, "id"), { numberLabel: L("numberLabel"), title: L("title"), body: L("body"), bullets: L("bullets") });
  if (!res.ok) return { error: res.error };
  applyChange(res.change);
  revalidatePath("/admin/process");
  return { ok: true };
}

export async function navAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("nav.edit");
  const res = await saveNavItem(db(), p, str(f, "id"), { labelAr: str(f, "labelAr"), labelEn: str(f, "labelEn"), sort: Number(str(f, "sort")), hidden: f.get("hidden") === "on" });
  if (!res.ok) return { error: res.error };
  applyChange(res.change);
  revalidatePath("/admin/menus");
  return { ok: true };
}

export async function redirectAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = str(f, "id") || null;
  const p = await authorize(id ? "redirects.edit" : "redirects.create");
  const res = await saveRedirect(db(), p, id, { from: str(f, "from"), to: str(f, "to"), status: Number(str(f, "status")) || 301 });
  if (!res.ok) return { error: res.error };
  applyChange(res.change);
  revalidatePath("/admin/redirects");
  return { ok: true };
}

export async function redirectArchiveAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("redirects.delete");
  const res = await setRedirectArchived(db(), p, str(f, "id"), str(f, "archived") === "1");
  if (!res.ok) return { error: res.error };
  applyChange(res.change);
  revalidatePath("/admin/redirects");
  return { ok: true };
}

export async function assignBookingAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("booking.edit");
  const res = await assignBooking(db(), p, str(f, "id"), str(f, "assignee") || null, loadPrincipal);
  if (!res.ok) return { error: res.error };
  revalidatePath(`/admin/bookings/${str(f, "id")}`);
  return { ok: true };
}

export async function assignLeadAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("lead.edit");
  const res = await assignLead(db(), p, str(f, "id"), str(f, "assignee") || null, loadPrincipal);
  if (!res.ok) return { error: res.error };
  revalidatePath(`/admin/leads/${str(f, "id")}`);
  return { ok: true };
}

/** One action for every quiz-draft edit (op field); publishing additionally needs quiz.publish. */
export async function quizAction(_prev: FormState, f: FormData): Promise<FormState> {
  const p = await authorize("quiz.edit");
  const op = str(f, "op");
  if (op === "publish") {
    const pub = await authorize("quiz.publish");
    const res = await publishDraft(db(), pub);
    if (!res.ok) return { error: res.error };
    applyChange({ type: "quiz" });
    revalidatePath("/admin/quiz");
    return { ok: true };
  }
  if (op === "discard") {
    const res = await discardDraft(db(), p);
    revalidatePath("/admin/quiz");
    return res.ok ? { ok: true } : { error: res.error };
  }
  const { draft } = await getDraft(db());
  let next: QuizDraft = draft;
  const pair = (line: string) => { const [a, e] = line.split("|").map((x) => x.trim()); return { ar: a ?? "", en: e ?? a ?? "" }; };
  const label = { ar: str(f, "ar").trim(), en: str(f, "en").trim() };
  const answers = str(f, "answers").split("\n").map((x) => x.trim()).filter(Boolean).map(pair);
  const problem = op === "addOption" || op === "addQuestion" ? newEntryError(draft, op, label, str(f, "questionId"), answers) : null;
  if (problem) return { error: problem };
  if (op === "texts") next = setTexts(draft, entries(f));
  else if (op === "addOption") next = addOption(draft, str(f, "questionId"), label);
  else if (op === "addQuestion") next = addQuestion(draft, label, answers);
  else if (op === "rule") {
    const id = str(f, "ruleId") || newId();
    const conditions = draft.questions.filter((q) => !q.archived).map((q) => ({ questionId: q.id, optionIds: f.getAll(`c:${q.id}`).map(String).filter((o) => q.options.some((x) => x.id === o)) })).filter((c) => c.optionIds.length);
    next = setRule(draft, { id, outcomeId: str(f, "outcomeId"), match: str(f, "match") === "any" ? "any" : "all", conditions });
  } else if (op === "removeRule") next = removeRule(draft, str(f, "ruleId"));
  else if (op === "up" || op === "down") next = moveRule(draft, str(f, "ruleId"), op === "up" ? -1 : 1);
  else if (op === "default") next = setDefault(draft, str(f, "outcomeId"));
  else return { error: "notFound" };
  const res = await saveDraft(db(), p, next);
  revalidatePath("/admin/quiz");
  return res.ok ? { ok: true } : { error: res.error };
}
