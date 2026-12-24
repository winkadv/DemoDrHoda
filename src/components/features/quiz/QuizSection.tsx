"use client";

/**
 * section.c1-quiz: React port of the reference's renderQuiz(), driven by the editable quiz in the
 * database (plan 9.4). The first question is server-rendered, so the content is crawlable.
 */
import { useEffect, useRef, useState } from "react";
import { loadMotion } from "@/components/features/motion";
import { recommend, type QuizDefinition } from "@/lib/quiz-engine";
import { toArabicDigits } from "@/lib/format/digits";
import { btn, flip, h2, link, wrap } from "@/components/c1/styles";
import type { Locale } from "@/lib/i18n/locales";
import type { ImgProps } from "@/lib/media-url";

type L = { en: string; ar: string };
export interface QuizProps {
  locale: Locale;
  heading: L;
  intro: L;
  markImage: ImgProps;
  definition: QuizDefinition;
  questions: { id: string; text: L; options: { id: string; label: L }[] }[];
  outcomes: Record<string, { techniqueKey: string; name: string; tag?: string; promise: L; why: L }>;
  ui: { counter: string; result: string; previous: string; retake: string; note: string; bookFor: string };
}

export function QuizSection(p: QuizProps) {
  const { locale } = p;
  const L = locale === "ar" ? "ar" : "en";
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const total = p.questions.length;
  const num = (n: number) => (locale === "ar" ? toArabicDigits(n) : String(n));

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!panelRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const children = panelRef.current.children;
    loadMotion().then(({ gsap }) => gsap.from(children, { opacity: 0, y: 14, stagger: 0.05, duration: 0.5, ease: "power3.out" }));
  }, [step, answers]);

  const answer = (optionId: string) => { setAnswers([...answers.slice(0, step), optionId]); setStep(step + 1); };
  const cur = p.questions[step];
  const result = step >= total
    ? p.outcomes[recommend(p.definition, Object.fromEntries(p.questions.map((q, i) => [q.id, answers[i] ?? ""]))).outcomeId]
    : undefined;

  return (
    <section className="c1-quiz relative overflow-hidden bg-teal-ink text-sand c1-sec py-section" id="c1-quiz">
      <img className="c1-quiz__mark absolute z-0 top-[50%] start-[-6%] h-[125%] w-auto [transform:translateY(-50%)] opacity-[.06] pointer-events-none max-860:h-[80%]" {...p.markImage} alt="" aria-hidden="true" />
      <div className={`${wrap} c1-quiz__grid relative z-1 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-[clamp(40px,6vw,96px)] items-center max-860:grid-cols-[1fr]`}>
        <div className="c1-quiz__intro flex flex-col items-center text-center [&_p]:mt-[22px] [&_p]:mx-auto [&_p]:mb-0 [&_p]:text-[17px] [&_p]:leading-[1.7] [&_p]:opacity-[.8] [&_p]:max-w-[40ch]">
          <h2 className={h2.replace("text-teal", "text-sand") + " mx-auto"} data-fade><span className={locale}>{p.heading[L]}</span></h2>
          <p data-fade><span className={locale}>{p.intro[L]}</span></p>
          <div className="c1-quiz__bars flex gap-[6px] mt-[40px] mx-auto mb-0 w-full max-w-[300px] [&_span]:flex-1 [&_span]:h-[2px] [&_span]:bg-sand-20 [&_span]:[transition:background_.5s_var(--ease)] [&_span.on]:bg-sand" data-quiz-bars aria-hidden="true">
            {p.questions.map((q, i) => <span key={q.id} className={i < step || step >= total ? "on" : undefined} />)}
          </div>
        </div>
        <div ref={panelRef} className="c1-quiz__panel flex flex-col items-center text-center min-h-[480px] justify-center py-[clamp(32px,4vw,56px)] px-[clamp(20px,3vw,48px)] [border:1px_solid_var(--sand-20)] bg-sand-03 max-860:min-h-0" data-quiz aria-live="polite">
          {cur ? (
            <>
              <p className="c1-quiz__count text-[13px] opacity-[.6]">{p.ui.counter.replace("{n}", num(step + 1)).replace("{total}", num(total))}</p>
              <h3 className="c1-quiz__q mt-[14px] text-[clamp(26px,2.6vw,38px)] font-[300] tracking-[-.02em] leading-[1.25] max-w-[22ch] ar:leading-[1.6]">{cur.text[L]}</h3>
              <div className="c1-quiz__opts w-full max-w-[460px] mt-[30px] [border-top:1px_solid_var(--sand-20)]">
                {cur.options.map((o, i) => (
                  <button key={o.id} type="button" className="c1-qopt group/qopt relative w-full flex justify-center items-center py-[20px] px-[44px] [border-bottom:1px_solid_var(--sand-20)] text-[clamp(18px,1.6vw,21px)] font-[300] text-center text-sand [transition:background_.4s_var(--ease)] hover:bg-sand-07 aria-pressed:bg-sand-07 aria-pressed:font-[500] [&_i]:absolute [&_i]:end-[14px] [&_i]:top-[50%] [&_i]:[translate:0_-50%] [&_i]:opacity-0 [&_i]:[transition:opacity_.3s,transform_.4s_var(--ease)] [&:hover_i]:opacity-100 [&:hover_i]:[transform:translateX(3px)] rtl:[&_i]:[transform:scaleX(-1)] rtl:[&:hover_i]:[transform:scaleX(-1)_translateX(3px)]" data-qa={i} aria-pressed={answers[step] === o.id} onClick={() => answer(o.id)}>
                    <span>{o.label[L]}</span><i className="ph-light ph-arrow-right" />
                  </button>
                ))}
              </div>
              {step > 0 && (
                <button type="button" className="c1-quiz__back mt-[24px] inline-flex items-center gap-[8px] text-[14px] text-sand opacity-[.75] hover:opacity-100" data-qback onClick={() => setStep(Math.max(0, step - 1))}>
                  <i className={`ph-light ph-arrow-left ${flip}`} />{p.ui.previous}
                </button>
              )}
            </>
          ) : result ? (
            <>
              <p className="c1-quiz__count text-[13px] opacity-[.6]">{p.ui.result}</p>
              <p className="c1-quiz__rec mt-[10px] text-[clamp(52px,6vw,92px)] font-[300] tracking-[-.045em] leading-[1]">{result.name}</p>
              {result.tag && <p className="mt-[12px] text-[15px] leading-[1.5] opacity-[.8]">{result.tag}</p>}
              <p className="c1-quiz__promise mt-[22px] mx-auto mb-0 text-[19px] leading-[1.6] max-w-[36ch]">{result.promise[L]}</p>
              <p className="c1-quiz__why mt-[12px] mx-auto mb-0 text-[15px] leading-[1.7] opacity-[.75] max-w-[42ch]">{result.why[L]}</p>
              <div className="c1-quiz__actions mt-[34px] flex flex-wrap justify-center items-center gap-[28px]">
                <button type="button" className={btn.quiz} data-book data-tech={result.techniqueKey}>{p.ui.bookFor.replace("{name}", result.name)}<i className={`ph-light ph-arrow-right ${flip}`} /></button>
                <button type="button" className={link.base} data-qback onClick={() => setStep(total - 1)}>{p.ui.previous}</button>
                <button type="button" className={link.base} data-qreset onClick={() => { setStep(0); setAnswers([]); }}>{p.ui.retake}</button>
              </div>
              <p className="c1-quiz__note mt-[26px] mx-auto mb-0 text-[12px] opacity-[.55] max-w-[48ch] leading-[1.6]">{p.ui.note}</p>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
