import "server-only";
import { mediaImg } from "@/lib/media-url";
import type { QuizProps } from "@/components/features/quiz/QuizSection";
import * as c from "./cached";
import type { SiteData } from "./site";

/** Props for the quiz section, shared by the homepage and the quiz page (one source of content). */
export async function quizProps(site: SiteData): Promise<QuizProps> {
  const quiz = await c.getQuiz();
  const section = site.sections.quiz as { h2: { ar: string; en: string }; intro: { ar: string; en: string }; markImageId: string };
  const ui = site.ui;
  return {
    locale: site.locale,
    heading: section.h2,
    intro: section.intro,
    markImage: mediaImg(site.media[section.markImageId], "quizMark"),
    definition: quiz.definition,
    questions: quiz.questions,
    outcomes: Object.fromEntries(Object.entries(quiz.outcomes).map(([id, o]) => {
      const technique = site.techniques.find((t) => t.key === o.techniqueKey);
      return [id, { ...o, name: technique?.name ?? "", tag: technique?.tag }];
    })),
    ui: { counter: ui["quiz.counter"] ?? "", result: ui["quiz.result"] ?? "", previous: ui["quiz.previous"] ?? "", retake: ui["quiz.retake"] ?? "", note: ui["quiz.note"] ?? "", bookFor: ui["quiz.bookFor"] ?? "" },
  };
}
