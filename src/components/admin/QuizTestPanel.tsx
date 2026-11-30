"use client";

import { useState } from "react";
import { recommend, type QuizDefinition } from "@/lib/quiz-engine";
import { ui } from "./ui";

/** Pick answers and see which rule fires, on the DRAFT (plan 9.4 test panel). */
export function QuizTestPanel({ definition, questions, outcomeNames, labels, locale }: {
  definition: QuizDefinition;
  questions: { id: string; text: string; options: { id: string; label: string }[] }[];
  outcomeNames: Record<string, string>;
  labels: { title: string; result: string; byRule: string; byDefault: string };
  locale: "ar" | "en";
}) {
  const [answers, setAnswers] = useState<Record<string, string>>(() => Object.fromEntries(questions.map((q) => [q.id, q.options[0]?.id ?? ""])));
  const res = recommend(definition, answers);
  const ruleNo = res.ruleId ? definition.rules.findIndex((r) => r.id === res.ruleId) + 1 : 0;
  return (
    <section className={ui.card} data-quiz-test>
      <h2 className="mb-3 font-medium">{labels.title}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {questions.map((q) => (
          <label key={q.id} className="block text-sm">
            <span className={ui.label}>{q.text}</span>
            <select className={ui.input} value={answers[q.id]} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} data-test-question={q.id}>
              {q.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </label>
        ))}
      </div>
      <p className="mt-4 text-lg" data-test-result>
        {labels.result}: <strong>{outcomeNames[res.outcomeId] ?? ""}</strong>{" "}
        <span className="text-sm text-brand-ink/60">{ruleNo ? labels.byRule.replace("{n}", locale === "ar" ? ruleNo.toLocaleString("ar-EG") : String(ruleNo)) : labels.byDefault}</span>
      </p>
    </section>
  );
}
