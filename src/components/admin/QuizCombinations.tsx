"use client";

import { useMemo, useState } from "react";
import { allCombinations, recommend, type QuizDefinition } from "@/lib/quiz-engine";
import { ui } from "./ui";

/** Rows rendered per step: the full table grows with the product of every question's answers. */
export const COMBINATIONS_PAGE = 200;

/**
 * "Check all combinations" (plan 9.4). The rows are built in the browser only when the section is
 * opened, and shown COMBINATIONS_PAGE at a time: the count multiplies with every answer added, and
 * rendering them all with the page made it tens of megabytes (40,960 rows with 8 answers per question).
 */
export function QuizCombinations({ definition, questions, outcomeNames, summary, labels }: {
  definition: QuizDefinition;
  questions: { id: string; options: { id: string; label: string }[] }[];
  outcomeNames: Record<string, string>;
  summary: string;
  labels: { title: string; showMore: string };
}) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(COMBINATIONS_PAGE);
  const rows = useMemo(() => (open ? allCombinations(definition).map((answers) => ({ answers, ...recommend(definition, answers) })) : []), [open, definition]);
  const label = (qid: string, oid: string) => questions.find((q) => q.id === qid)?.options.find((o) => o.id === oid)?.label;
  return (
    <details className={ui.card} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer font-medium">{labels.title}: {summary}</summary>
      {open && (
        <>
          <table className={`${ui.table} mt-3`} data-combinations={rows.length}>
            <tbody>
              {rows.slice(0, shown).map((row, i) => (
                <tr key={i} className={row.ruleId ? "" : "bg-amber-50"}>
                  <td className={ui.td}>{questions.map((q) => label(q.id, row.answers[q.id]!)).join(" · ")}</td>
                  <td className={ui.td}>{outcomeNames[row.outcomeId]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown < rows.length && (
            <button type="button" className={`${ui.btnGhost} mt-3`} onClick={() => setShown((n) => n + COMBINATIONS_PAGE)}>
              {labels.showMore.replace("{n}", String(Math.min(COMBINATIONS_PAGE, rows.length - shown)))}
            </button>
          )}
        </>
      )}
    </details>
  );
}
