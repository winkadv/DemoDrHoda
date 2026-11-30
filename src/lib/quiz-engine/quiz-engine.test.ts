import { describe, expect, it } from "vitest";
import { allCombinations, recommend, validateQuiz, type QuizDefinition } from "./index";
import { originalQuiz } from "../../../tests/unit/reference-code";

/** The seed's rules (plan 1.9) expressed in the editable model. */
const optionCounts = [3, 2, 2, 2, 2];
const questions = optionCounts.map((n, q) => ({ id: `q${q}`, options: Array.from({ length: n }, (_, o) => ({ id: `q${q}o${o}` })) }));
const def: QuizDefinition = {
  questions,
  rules: [
    { id: "r1", outcomeId: "less", match: "any", conditions: [{ questionId: "q0", optionIds: ["q0o2"] }, { questionId: "q1", optionIds: ["q1o1"] }] },
    { id: "r2", outcomeId: "fit", match: "all", conditions: [{ questionId: "q2", optionIds: ["q2o1"] }] },
    { id: "r3", outcomeId: "tide", match: "all", conditions: [{ questionId: "q3", optionIds: ["q3o1"] }, { questionId: "q4", optionIds: ["q4o1"] }] },
    { id: "r4", outcomeId: "plus", match: "all", conditions: [{ questionId: "q3", optionIds: ["q3o1"] }] },
  ],
  defaultOutcomeId: "shot",
};

describe("quiz engine", () => {
  it("matches the reference's decision for all 48 answer combinations (differential)", () => {
    const original = originalQuiz();
    const combos = allCombinations(def);
    expect(combos).toHaveLength(48);
    for (const answers of combos) {
      const indexes = questions.map((q) => q.options.findIndex((o) => o.id === answers[q.id]));
      expect(recommend(def, answers).outcomeId, JSON.stringify(indexes)).toBe(original(indexes));
    }
  });

  it("first matching rule wins, otherwise the default", () => {
    expect(recommend(def, { q0: "q0o2", q2: "q2o1" })).toEqual({ outcomeId: "less", ruleId: "r1" });
    expect(recommend(def, { q0: "q0o0", q1: "q1o0", q2: "q2o0", q3: "q3o0", q4: "q4o0" })).toEqual({ outcomeId: "shot", ruleId: null });
  });

  it("archived rules are skipped", () => {
    const d = { ...def, rules: def.rules.map((r) => (r.id === "r1" ? { ...r, archived: true } : r)) };
    expect(recommend(d, { q0: "q0o2", q1: "q1o0", q2: "q2o0", q3: "q3o0", q4: "q4o0" }).outcomeId).toBe("shot");
  });

  it("validation blocks rules that use archived questions or answers, and missing outcomes", () => {
    const outcomes = ["shot", "plus", "less", "fit", "tide"];
    expect(validateQuiz(def, outcomes)).toEqual([]);
    const archivedQuestion = { ...def, questions: def.questions.map((q) => (q.id === "q2" ? { ...q, archived: true } : q)) };
    expect(validateQuiz(archivedQuestion, outcomes).join()).toMatch(/archived or missing question/);
    const missingAnswer = { ...def, questions: def.questions.map((q) => (q.id === "q3" ? { ...q, options: [q.options[0]!] } : q)) };
    expect(validateQuiz(missingAnswer, outcomes).join()).toMatch(/archived or missing answer/);
    expect(validateQuiz({ ...def, defaultOutcomeId: "nope" }, outcomes).join()).toMatch(/default outcome/);
  });
});
