import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { combinationTable, getDraft, problemsOf, techniqueNames, toDefinition } from "@/server/admin/quiz";
import { quizAction } from "@/server/actions/admin/structure";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { QuizTestPanel } from "@/components/admin/QuizTestPanel";
import { QuizCombinations } from "@/components/admin/QuizCombinations";
import { Field, PageHeader, ui } from "@/components/admin/ui";

/** Quiz editor (plan 9.4): edit a draft, test it, check every combination, then publish. */
export default async function QuizAdminPage() {
  const p = await authorize("quiz.view");
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const { draft, unpublished } = await getDraft(db());
  const names = await techniqueNames(db());
  const l = p.adminLocale;
  const outcomeName = Object.fromEntries(draft.outcomes.map((o) => [o.id, names[o.techniqueId] ?? o.id]));
  const active = draft.questions.filter((q) => !q.archived);
  const problems = problemsOf(draft);
  const definition = toDefinition(draft);
  // Counts only: the rows themselves are built in the browser when the section is opened.
  const table = combinationTable(draft);
  const defaultsOnly = table.filter((r) => !r.ruleId).length;
  const editable = can(p, "quiz.edit");
  const op = (name: string, extra: Record<string, string> = {}) => ({ op: name, ...extra });
  const n = (x: number) => (l === "ar" ? x.toLocaleString("ar-EG") : String(x));

  return (
    <>
      <PageHeader title={t("quiz.title")} actions={can(p, "quiz.publish") && unpublished && <ActionForm action={quizAction} dict={dict} errorPrefix="quiz.error." submit={t("quiz.publish")} hidden={op("publish")} />} />
      <div className="space-y-6">
        {unpublished && (
          <div className={`${ui.card} flex flex-wrap items-center justify-between gap-3`}>
            <p className="text-sm">{t("quiz.draftNote")}</p>
            {editable && <ActionForm action={quizAction} dict={dict} errorPrefix="quiz.error." submit={t("quiz.discard")} danger hidden={op("discard")} />}
          </div>
        )}
        {problems.length > 0 && (
          <div className={ui.error}>
            <p className="font-medium">{t("quiz.problems")}</p>
            <ul className="list-disc ps-5" dir="ltr">{problems.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        )}

        <section className={ui.card}>
          <h2 className="mb-3 font-medium">{t("quiz.questions")}</h2>
          <fieldset disabled={!editable}>
            <ActionForm action={quizAction} dict={dict} errorPrefix="quiz.error." submit={t("app.save")} hidden={op("texts")}>
              {draft.questions.map((q, qi) => (
                <div key={q.id} className={`space-y-2 rounded-md border border-brand/10 p-3 ${q.archived ? "opacity-50" : ""}`}>
                  <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto] md:items-center">
                    <input className={ui.input} name={`q:${q.id}:ar`} defaultValue={q.text.ar} dir="rtl" aria-label={`${t("quiz.question")} ${qi + 1}`} />
                    <input className={ui.input} name={`q:${q.id}:en`} defaultValue={q.text.en} dir="ltr" aria-label={`${t("quiz.question")} ${qi + 1}`} />
                    <label className="flex items-center gap-2 text-sm"><input type="hidden" name={`q:${q.id}:archived`} value="" /><input type="checkbox" name={`q:${q.id}:archived`} defaultChecked={!!q.archived} />{t("quiz.archived")}</label>
                  </div>
                  {q.options.map((o) => (
                    <div key={o.id} className={`grid gap-2 ps-6 md:grid-cols-[1fr_1fr_auto] md:items-center ${o.archived ? "opacity-50" : ""}`}>
                      <input className={ui.input} name={`o:${o.id}:ar`} defaultValue={o.label.ar} dir="rtl" aria-label={t("quiz.answer")} />
                      <input className={ui.input} name={`o:${o.id}:en`} defaultValue={o.label.en} dir="ltr" aria-label={t("quiz.answer")} />
                      <label className="flex items-center gap-2 text-sm"><input type="hidden" name={`o:${o.id}:archived`} value="" /><input type="checkbox" name={`o:${o.id}:archived`} defaultChecked={!!o.archived} />{t("quiz.archived")}</label>
                    </div>
                  ))}
                </div>
              ))}
              <h3 className="pt-2 font-medium">{t("quiz.outcomes")}</h3>
              {draft.outcomes.map((o) => (
                <div key={o.id} className="space-y-2 rounded-md border border-brand/10 p-3">
                  <p className="text-sm font-medium">{outcomeName[o.id]}</p>
                  <div className="grid gap-2 md:grid-cols-2">
                    <input className={ui.input} name={`p:${o.id}:ar`} defaultValue={o.promise.ar} dir="rtl" aria-label={t("quiz.promise")} />
                    <input className={ui.input} name={`p:${o.id}:en`} defaultValue={o.promise.en} dir="ltr" aria-label={t("quiz.promise")} />
                    <textarea className={ui.input} name={`w:${o.id}:ar`} defaultValue={o.why.ar} rows={2} dir="rtl" aria-label={t("quiz.why")} />
                    <textarea className={ui.input} name={`w:${o.id}:en`} defaultValue={o.why.en} rows={2} dir="ltr" aria-label={t("quiz.why")} />
                  </div>
                </div>
              ))}
            </ActionForm>
          </fieldset>
          {editable && (
            <details className="admin-disclosure mt-4"><summary className="admin-editor-summary">{t("quiz.addQuestion")} / {t("quiz.addAnswer")}</summary><div className="grid gap-4 md:grid-cols-2">
              {active.map((q) => (
                <ActionForm key={q.id} action={quizAction} dict={dict} errorPrefix="quiz.error." submit={t("quiz.addAnswer")} hidden={op("addOption", { questionId: q.id })} className="flex flex-wrap items-end gap-2">
                  <span className="w-full text-xs text-brand-ink/60">{q.text[l]}</span>
                  <input className={ui.input} name="ar" required dir="rtl" aria-label={t("content.arabic")} />
                  <input className={ui.input} name="en" required dir="ltr" aria-label={t("content.english")} />
                </ActionForm>
              ))}
              <ActionForm action={quizAction} dict={dict} errorPrefix="quiz.error." submit={t("quiz.addQuestion")} hidden={op("addQuestion")}>
                <div className="grid gap-2 md:grid-cols-2">
                  <input className={ui.input} name="ar" required dir="rtl" aria-label={t("content.arabic")} />
                  <input className={ui.input} name="en" required dir="ltr" aria-label={t("content.english")} />
                </div>
                <Field label={t("quiz.firstAnswers")}><textarea className={ui.input} name="answers" rows={3} required /></Field>
              </ActionForm>
            </div></details>
          )}
        </section>

        <details className={`${ui.card} admin-disclosure`}>
          <summary className="admin-editor-summary">{t("quiz.rules")}</summary>
          <div className="space-y-3">
            {[...draft.rules, null].map((r, ri) => (
              <fieldset key={r?.id ?? "new"} disabled={!editable} className="rounded-md border border-brand/10 p-3" data-rule={ri + 1}>
                <ActionForm action={quizAction} dict={dict} errorPrefix="quiz.error." submit={r ? t("app.save") : t("quiz.addRule")} hidden={op("rule", r ? { ruleId: r.id } : {})}>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{r ? `${n(ri + 1)}.` : ""} {t("quiz.if")}</span>
                    <select className="rounded-md border border-brand/25 px-2 py-1" name="match" defaultValue={r?.match ?? "all"} aria-label={t("quiz.if")}>
                      <option value="all">{t("quiz.matchAll")}</option>
                      <option value="any">{t("quiz.matchAny")}</option>
                    </select>
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    {active.map((q) => {
                      const cond = r?.conditions.find((c) => c.questionId === q.id);
                      return (
                        <div key={q.id} className="text-sm">
                          <p className="text-xs text-brand-ink/60">{q.text[l]}</p>
                          <div className="flex flex-wrap gap-x-3">
                            {q.options.filter((o) => !o.archived).map((o) => (
                              <label key={o.id} className="flex items-center gap-1"><input type="checkbox" name={`c:${q.id}`} value={o.id} defaultChecked={!!cond?.optionIds.includes(o.id)} />{o.label[l]}</label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span>{t("quiz.then")}</span>
                    <select className="rounded-md border border-brand/25 px-2 py-1" name="outcomeId" defaultValue={r?.outcomeId ?? draft.outcomes[0]?.id} aria-label={t("quiz.then")}>
                      {draft.outcomes.map((o) => <option key={o.id} value={o.id}>{outcomeName[o.id]}</option>)}
                    </select>
                  </div>
                </ActionForm>
                {r && editable && (
                  <div className="mt-2 flex gap-2">
                    <ActionForm action={quizAction} dict={dict} errorPrefix="quiz.error." submit={t("quiz.up")} hidden={op("up", { ruleId: r.id })} className="inline" />
                    <ActionForm action={quizAction} dict={dict} errorPrefix="quiz.error." submit={t("quiz.down")} hidden={op("down", { ruleId: r.id })} className="inline" />
                    <ActionForm action={quizAction} dict={dict} errorPrefix="quiz.error." submit={t("quiz.remove")} danger hidden={op("removeRule", { ruleId: r.id })} className="inline" />
                  </div>
                )}
              </fieldset>
            ))}
            <fieldset disabled={!editable}>
              <ActionForm action={quizAction} dict={dict} errorPrefix="quiz.error." submit={t("app.save")} hidden={op("default")} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{t("quiz.otherwise")}</span>
                <select className="rounded-md border border-brand/25 px-2 py-1" name="outcomeId" defaultValue={draft.defaultOutcomeId} aria-label={t("quiz.otherwise")}>
                  {draft.outcomes.map((o) => <option key={o.id} value={o.id}>{outcomeName[o.id]}</option>)}
                </select>
              </ActionForm>
            </fieldset>
          </div>
        </details>

        <QuizTestPanel
          definition={definition}
          questions={active.map((q) => ({ id: q.id, text: q.text[l], options: q.options.filter((o) => !o.archived).map((o) => ({ id: o.id, label: o.label[l] })) }))}
          outcomeNames={outcomeName}
          labels={{ title: t("quiz.test"), result: t("quiz.result"), byRule: t("quiz.byRule"), byDefault: t("quiz.byDefault") }}
          locale={l}
        />

        <QuizCombinations
          definition={definition}
          questions={active.map((q) => ({ id: q.id, options: q.options.map((o) => ({ id: o.id, label: o.label[l] })) }))}
          outcomeNames={outcomeName}
          summary={t("quiz.combinationsCount", { n: table.length, d: defaultsOnly })}
          labels={{ title: t("quiz.combinations"), showMore: t("quiz.showMore") }}
        />
      </div>
    </>
  );
}
