/**
 * Quiz engine (plan 9.4): ordered rules, first match wins, otherwise the default outcome.
 * Pure and data-driven so the admin can edit questions, answers, rules and outcomes.
 */

export interface QuizQuestion { id: string; options: { id: string }[]; archived?: boolean }
export interface QuizCondition { questionId: string; optionIds: string[] }
export interface QuizRule { id: string; outcomeId: string; match: "all" | "any"; conditions: QuizCondition[]; archived?: boolean }
export interface QuizDefinition { questions: QuizQuestion[]; rules: QuizRule[]; defaultOutcomeId: string }

/** answers: questionId → chosen optionId */
export type QuizAnswers = Record<string, string>;

export function recommend(def: QuizDefinition, answers: QuizAnswers): { outcomeId: string; ruleId: string | null } {
  for (const rule of def.rules) {
    if (rule.archived || !rule.conditions.length) continue;
    const hit = (c: QuizCondition) => c.optionIds.includes(answers[c.questionId] ?? "");
    const matched = rule.match === "all" ? rule.conditions.every(hit) : rule.conditions.some(hit);
    if (matched) return { outcomeId: rule.outcomeId, ruleId: rule.id };
  }
  return { outcomeId: def.defaultOutcomeId, ruleId: null };
}

/** Every answer combination of the active questions (the admin "check all combinations" table). */
export function allCombinations(def: QuizDefinition): QuizAnswers[] {
  const active = def.questions.filter((q) => !q.archived);
  return active.reduce<QuizAnswers[]>(
    (acc, q) => acc.flatMap((a) => q.options.map((o) => ({ ...a, [q.id]: o.id }))),
    [{}],
  );
}

/** Problems that must block publishing (plan 9.4). */
export function validateQuiz(def: QuizDefinition, outcomeIds: string[]): string[] {
  const problems: string[] = [];
  const questions = new Map(def.questions.map((q) => [q.id, q]));
  if (!outcomeIds.includes(def.defaultOutcomeId)) problems.push("The default outcome does not exist.");
  for (const rule of def.rules.filter((r) => !r.archived)) {
    if (!outcomeIds.includes(rule.outcomeId)) problems.push(`Rule ${rule.id} points to a missing outcome.`);
    if (!rule.conditions.length) problems.push(`Rule ${rule.id} has no conditions.`);
    for (const c of rule.conditions) {
      const q = questions.get(c.questionId);
      if (!q || q.archived) problems.push(`Rule ${rule.id} uses an archived or missing question.`);
      else if (c.optionIds.some((id) => !q.options.some((o) => o.id === id))) problems.push(`Rule ${rule.id} uses an archived or missing answer.`);
    }
  }
  return problems;
}
