import { index, integer, pgEnum, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { archive, id, localized, timestamps } from "./common";
import { technique } from "./techniques";

/** Simple quiz editor model (plan 9.4): questions, answers, outcomes, ordered rules. */
export const quizQuestion = pgTable("quiz_question", {
  id: id(),
  sort: integer("sort").notNull(),
  text: localized("text").notNull(),
  ...timestamps,
  ...archive,
});

export const quizOption = pgTable(
  "quiz_option",
  {
    id: id(),
    questionId: uuid("question_id").notNull().references(() => quizQuestion.id),
    sort: integer("sort").notNull(),
    label: localized("label").notNull(),
    ...timestamps,
    ...archive,
  },
  (t) => [index("quiz_option_question_idx").on(t.questionId, t.sort)],
);

/** What the visitor sees for a recommendation; the title is the technique's name. */
export const quizOutcome = pgTable("quiz_outcome", {
  id: id(),
  techniqueId: uuid("technique_id").notNull().references(() => technique.id),
  promise: localized("promise").notNull(),
  why: localized("why").notNull(),
  ...timestamps,
  ...archive,
});

export const quizMatchEnum = pgEnum("quiz_match", ["all", "any"]);

/** Read top to bottom; the first matching rule wins (plan 9.4). */
export const quizRule = pgTable("quiz_rule", {
  id: id(),
  priority: integer("priority").notNull(),
  outcomeId: uuid("outcome_id").notNull().references(() => quizOutcome.id),
  match: quizMatchEnum("match").notNull().default("all"),
  ...timestamps,
  ...archive,
});

export const quizRuleCondition = pgTable("quiz_rule_condition", {
  id: id(),
  ruleId: uuid("rule_id").notNull().references(() => quizRule.id),
  questionId: uuid("question_id").notNull().references(() => quizQuestion.id),
  optionIds: uuid("option_ids").array().notNull(),
  ...timestamps,
});

/** Single-row settings for the quiz ("Otherwise recommend ..."). */
export const quizSetting = pgTable("quiz_setting", {
  key: text("key").primaryKey().default("default"),
  defaultOutcomeId: uuid("default_outcome_id").notNull().references(() => quizOutcome.id),
  ...timestamps,
});
