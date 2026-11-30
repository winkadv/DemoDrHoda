// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { COMBINATIONS_PAGE, QuizCombinations } from "./QuizCombinations";
import type { QuizDefinition } from "@/lib/quiz-engine";

afterEach(cleanup);

// 3 questions × 8 answers = 512 combinations: more than two pages of rows.
const ids = (q: number) => Array.from({ length: 8 }, (_, i) => `q${q}o${i}`);
const definition: QuizDefinition = {
  questions: [0, 1, 2].map((q) => ({ id: `q${q}`, options: ids(q).map((id) => ({ id })) })),
  rules: [{ id: "r1", outcomeId: "shot", match: "all", conditions: [{ questionId: "q0", optionIds: ["q0o0"] }] }],
  defaultOutcomeId: "core",
};
const questions = definition.questions.map((q) => ({ id: q.id, options: q.options.map((o) => ({ id: o.id, label: `L-${o.id}` })) }));
const view = () => render(
  <QuizCombinations definition={definition} questions={questions} outcomeNames={{ shot: "Elite Shot", core: "Elite Core" }} summary="512 combinations" labels={{ title: "All answer combinations", showMore: "Show {n} more" }} />,
);
const open = (c: HTMLElement) => {
  const d = c.querySelector("details")!;
  d.open = true;
  fireEvent(d, new Event("toggle"));
};

describe("quiz combinations table", () => {
  it("renders no rows with the page: only the summary until the section is opened", () => {
    const { container } = view();
    expect(container.textContent).toContain("All answer combinations: 512 combinations");
    expect(container.querySelectorAll("tr")).toHaveLength(0);
  });

  it("shows the rows one page at a time and can reach every combination", () => {
    const { container, getByRole } = view();
    open(container);
    expect(container.querySelector("table")!.getAttribute("data-combinations")).toBe("512");
    expect(container.querySelectorAll("tr")).toHaveLength(COMBINATIONS_PAGE);
    fireEvent.click(getByRole("button", { name: `Show ${COMBINATIONS_PAGE} more` }));
    expect(container.querySelectorAll("tr")).toHaveLength(2 * COMBINATIONS_PAGE);
    fireEvent.click(getByRole("button", { name: `Show ${512 - 2 * COMBINATIONS_PAGE} more` }));
    expect(container.querySelectorAll("tr")).toHaveLength(512);
    expect(container.querySelector("button")).toBeNull();
  });

  it("labels each row with its answers and outcome, and marks rows that reach only the default", () => {
    const { container } = view();
    open(container);
    const [first] = container.querySelectorAll("tr");
    expect(first!.textContent).toBe("L-q0o0 · L-q1o0 · L-q2o0Elite Shot");
    const byDefault = [...container.querySelectorAll("tr")].find((tr) => tr.textContent!.startsWith("L-q0o1"))!;
    expect(byDefault.textContent).toContain("Elite Core");
    expect(byDefault.className).toContain("bg-amber-50");
  });
});
