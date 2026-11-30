import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { listUiStrings } from "@/server/admin/content";
import { uiStringAction } from "@/server/actions/admin/content";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader, ui } from "@/components/admin/ui";

/** Site texts (UI strings), including the D-21 copy waiting for review. Search keeps the page short. */
export default async function UiStringsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const p = await authorize("ui_strings.view");
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const q = ((await searchParams).q ?? "").trim().toLowerCase();
  const all = await listUiStrings(db());
  const editable = can(p, "ui_strings.edit");
  return <>
    <PageHeader title={t("ui.title")} description={t("ux.textsIntro")} />
    <DataTable locale={p.adminLocale} initialQuery={q} columns={[t("ui.key"), t("content.arabic"), t("content.english"), t("app.actions")]} rows={all.map((r) => ({
      id: r.key, search: `${r.key} ${r.ar} ${r.en}`, sort: [r.key, r.ar, r.en], cells: [
        <bdi key="key" className="font-mono text-xs">{r.key}</bdi>, <p key="ar" dir="rtl">{r.ar.slice(0, 120)}</p>, <p key="en" dir="ltr">{r.en.slice(0, 120)}</p>,
        <details key="edit" className="admin-disclosure"><summary className="admin-editor-summary">{editable ? t("app.edit") : t("ux.details")}</summary><fieldset disabled={!editable} className="min-w-64"><ActionForm action={uiStringAction} dict={dict} errorPrefix="content.error." submit={t("app.save")} hidden={{ key: r.key }}>
          <label className="block"><span className={ui.label}>{t("content.arabic")}</span><textarea className={ui.input} name="ar" rows={3} defaultValue={r.ar} dir="rtl" /></label>
          <label className="block"><span className={ui.label}>{t("content.english")}</span><textarea className={ui.input} name="en" rows={3} defaultValue={r.en} dir="ltr" /></label>
        </ActionForm></fieldset></details>,
      ],
    }))} />
  </>;
}
