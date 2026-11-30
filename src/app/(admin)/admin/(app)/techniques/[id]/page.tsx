import { LanguageFields } from "@/components/admin/LanguageFields";
import { notFound } from "next/navigation";
import { adminDict, adminT, type AdminKey } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { listTechniquesAdmin, TECHNIQUE_FIELDS } from "@/server/admin/structure";
import { techniqueAction } from "@/server/actions/admin/structure";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { Field, PageHeader, ui } from "@/components/admin/ui";

const LABEL: Record<(typeof TECHNIQUE_FIELDS)[number], AdminKey> = {
  name: "technique.name", tag: "technique.tag", bookingSubtitle: "technique.bookingSubtitle", lead: "technique.lead", description: "technique.description",
  bestSuitedFor: "technique.bestSuitedFor", goal: "technique.goal", metaTitle: "content.metaTitle", metaDescription: "content.metaDescription",
};
const LONG = new Set(["lead", "description", "metaDescription"]);

export default async function TechniqueAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await authorize("technique.view");
  const id = (await params).id;
  const x = (await listTechniquesAdmin(db())).find((r) => r.id === id);
  if (!x) notFound();
  const t = adminT(p.adminLocale);
  return (
    <>
      <PageHeader title={x.brandName} />
      <div className={ui.card}>
        <p className={`${ui.hint} mb-4`}>{t("technique.fixed")}</p>
        <fieldset disabled={!can(p, "technique.edit")}>
          <ActionForm action={techniqueAction} dict={adminDict(p.adminLocale)} errorPrefix="content.error." submit={t("app.save")} hidden={{ id: x.id }}>
            <Field label={t("technique.intensity")}><input className={`${ui.input} max-w-24`} type="number" name="intensity" min={1} max={3} defaultValue={x.intensity} /></Field>
            <LanguageFields locale={p.adminLocale} {...Object.fromEntries((["ar", "en"] as const).map((l) => [l, (
                <div key={l} className="space-y-3" dir={l === "ar" ? "rtl" : "ltr"}>
                  <p className="text-sm font-medium">{l === "ar" ? t("content.arabic") : t("content.english")}</p>
                  {TECHNIQUE_FIELDS.map((f) => (
                    <Field key={f} label={t(LABEL[f])}>
                      {LONG.has(f) ? <textarea className={ui.input} name={`${l}.${f}`} rows={3} defaultValue={x[l][f] ?? ""} /> : <input className={ui.input} name={`${l}.${f}`} defaultValue={x[l][f] ?? ""} />}
                    </Field>
                  ))}
                  <Field label={t("technique.bullets")}><textarea className={ui.input} name={`${l}.bullets`} rows={5} defaultValue={x[l].bullets.join("\n")} /></Field>
                </div>
              )])) as { ar: React.ReactNode; en: React.ReactNode }} />
          </ActionForm>
        </fieldset>
      </div>
    </>
  );
}
