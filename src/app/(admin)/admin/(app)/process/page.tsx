import { LanguageFields } from "@/components/admin/LanguageFields";
import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { listProcessAdmin } from "@/server/admin/structure";
import { processAction } from "@/server/actions/admin/structure";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { Field, PageHeader, ui } from "@/components/admin/ui";

export default async function ProcessAdminPage() {
  const p = await authorize("process.view");
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const steps = await listProcessAdmin(db());
  return (
    <>
      <PageHeader title={t("process.title")} />
      <div className="space-y-4">
        {steps.map((st) => (
          <details key={st.id} className={`${ui.card} admin-disclosure`}><summary className="admin-editor-summary">{st.numberLabel[p.adminLocale]} · {st.title[p.adminLocale]}</summary>
            <fieldset disabled={!can(p, "process.edit")}>
              <ActionForm action={processAction} dict={dict} errorPrefix="process.error." submit={t("app.save")} hidden={{ id: st.id }}>
                <LanguageFields locale={p.adminLocale} {...Object.fromEntries((["ar", "en"] as const).map((l) => [l, (
                    <div key={l} className="space-y-3" dir={l === "ar" ? "rtl" : "ltr"}>
                      <Field label={t("process.number")}><input className={ui.input} name={`numberLabel.${l}`} defaultValue={st.numberLabel[l]} /></Field>
                      <Field label={t("process.stepTitle")}><input className={ui.input} name={`title.${l}`} defaultValue={st.title[l]} /></Field>
                      <Field label={t("process.body")}><textarea className={ui.input} name={`body.${l}`} rows={3} defaultValue={st.body[l]} /></Field>
                      <Field label={t("process.bullets")}><textarea className={ui.input} name={`bullets.${l}`} rows={3} defaultValue={st.bullets.map((b) => b[l]).join("\n")} /></Field>
                    </div>
                  )])) as { ar: React.ReactNode; en: React.ReactNode }} />
              </ActionForm>
            </fieldset>
          </details>
        ))}
      </div>
    </>
  );
}
