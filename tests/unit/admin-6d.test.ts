import { describe, expect, it } from "vitest";
import { applyEdits, leaves } from "@/server/admin/sections";
import { addOption, addQuestion, moveRule, newEntryError, problemsOf, removeRule, setDefault, setRule, setTexts, toDefinition, type QuizDraft } from "@/server/admin/quiz";

const content = { h2: { ar: "عنوان", en: "Title" }, lines: [{ ar: "سطر", en: "Line" }], imageId: "01a1368a-2b16-730e-847c-e5f091e60978", label: "Label", count: 3, flag: true };

describe("homepage section editing keeps the structure (Phase 6d)", () => {
  it("finds every editable value", () => {
    expect(leaves(content).map((l) => [l.kind, l.path])).toEqual([["localized", "h2"], ["localized", "lines.0"], ["media", "imageId"], ["text", "label"], ["number", "count"], ["flag", "flag"]]);
  });
  it("changes values only; unknown paths and new keys are ignored", () => {
    const r = applyEdits(content, { "h2.ar": "جديد", "lines.0.en": "New line", "nope.ar": "x", "lines.5.ar": "x", "__proto__.x": "y" });
    expect(r.ok && r.content).toEqual({ ...content, h2: { ar: "جديد", en: "Title" }, lines: [{ ar: "سطر", en: "New line" }] });
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
  it("refuses to empty a text or to put a non-id into an image field", () => {
    expect(applyEdits(content, { "h2.en": "  " })).toEqual({ ok: false, error: "required" });
    expect(applyEdits(content, { imageId: "javascript:alert(1)" })).toEqual({ ok: false, error: "required" });
    expect(applyEdits(content, { count: "abc" })).toEqual({ ok: false, error: "required" });
  });
});

const L = (x: string) => ({ ar: `${x}-ar`, en: `${x}-en` });
const draft: QuizDraft = {
  questions: [{ id: "q1", text: L("age"), options: [{ id: "o1", label: L("young") }, { id: "o2", label: L("older") }] }],
  outcomes: [{ id: "shot", techniqueId: "t1", promise: L("p"), why: L("w") }, { id: "fit", techniqueId: "t2", promise: L("p2"), why: L("w2") }],
  rules: [{ id: "r1", outcomeId: "fit", match: "all", conditions: [{ questionId: "q1", optionIds: ["o2"] }] }],
  defaultOutcomeId: "shot",
};

describe("quiz draft editing (Phase 6d)", () => {
  it("a valid draft has no problems", () => expect(problemsOf(draft)).toEqual([]));
  it("archiving an answer used by a rule blocks publishing", () => {
    const d = setTexts(draft, { "o:o2:archived": "on" });
    expect(problemsOf(d).join(" ")).toMatch(/archived or missing answer/);
    expect(toDefinition(d).questions[0]!.options.map((o) => o.id)).toEqual(["o1"]);
  });
  it("texts, answers, questions, rules, order and default are edited on the draft only", () => {
    let d = setTexts(draft, { "q:q1:en": "How old are you?", "p:shot:ar": "وعد" });
    expect(d.questions[0]!.text.en).toBe("How old are you?");
    expect(d.outcomes[0]!.promise.ar).toBe("وعد");
    d = addOption(d, "q1", L("senior"));
    expect(d.questions[0]!.options).toHaveLength(3);
    d = addQuestion(d, L("goal"), [L("a"), L("b")]);
    expect(d.questions).toHaveLength(2);
    d = setRule(d, { id: "r2", outcomeId: "shot", match: "any", conditions: [{ questionId: "q1", optionIds: ["o1"] }] });
    d = moveRule(d, "r2", -1);
    expect(d.rules.map((r) => r.id)).toEqual(["r2", "r1"]);
    d = removeRule(d, "r1");
    expect(d.rules.map((r) => r.id)).toEqual(["r2"]);
    expect(setDefault(d, "fit").defaultOutcomeId).toBe("fit");
    expect(setDefault(d, "unknown").defaultOutcomeId).toBe("shot");
    expect(draft.rules).toHaveLength(1); // pure: the original is untouched
  });
  it("a question needs at least two answers and texts in both languages", () => {
    expect(problemsOf(addQuestion(draft, L("x"), [L("only")])).join(" ")).toMatch(/at least two answers/);
    expect(problemsOf(setTexts(draft, { "q:q1:ar": "" })).join(" ")).toMatch(/no text/);
  });
});

describe("quiz: new questions and answers are validated on the server", () => {
  it("rejects a blank answer or question in either language", () => {
    expect(newEntryError(draft, "addOption", { ar: "", en: "" }, "q1", [])).toBe("emptyLabel");
    expect(newEntryError(draft, "addOption", { ar: "نعم", en: "" }, "q1", [])).toBe("emptyLabel");
    expect(newEntryError(draft, "addQuestion", { ar: "", en: "Goal" }, "", [L("a")])).toBe("emptyLabel");
  });
  it("rejects an answer for a missing or archived question, and a question without answers", () => {
    expect(newEntryError(draft, "addOption", L("x"), "nope", [])).toBe("notFound");
    expect(newEntryError(setTexts(draft, { "q:q1:archived": "on" }), "addOption", L("x"), "q1", [])).toBe("notFound");
    expect(newEntryError(draft, "addQuestion", L("goal"), "", [])).toBe("noAnswers");
  });
  it("accepts complete entries", () => {
    expect(newEntryError(draft, "addOption", L("senior"), "q1", [])).toBeNull();
    expect(newEntryError(draft, "addQuestion", L("goal"), "", [L("a"), L("b")])).toBeNull();
  });
});
