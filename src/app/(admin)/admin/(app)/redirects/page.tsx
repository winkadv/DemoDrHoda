import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { listRedirectsAdmin } from "@/server/admin/structure";
import { redirectAction, redirectArchiveAction } from "@/server/actions/admin/structure";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { DataTable } from "@/components/admin/DataTable";
import { Field, PageHeader, ui } from "@/components/admin/ui";

export default async function RedirectsPage() {
  const p = await authorize("redirects.view");
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const rows = await listRedirectsAdmin(db());
  const fields = (r?: typeof rows[number]) => <>
    <Field label={t("redirects.from")} hint={t("redirects.hint")}><input className={ui.input} name="from" defaultValue={r?.fromPath} placeholder="/en/old-page" required dir="ltr" /></Field>
    <Field label={t("redirects.to")}><input className={ui.input} name="to" defaultValue={r?.toPath} placeholder="/en/new-page" required dir="ltr" /></Field>
    <Field label={t("ux.redirectType")}><select className={ui.input} name="status" defaultValue={String(r?.status ?? 301)}><option value="301">{t("redirects.permanent")}</option><option value="302">{t("redirects.temporary")}</option></select></Field>
  </>;
  return <>
    <PageHeader title={t("redirects.title")} description={t("ux.redirectsIntro")} />
    {can(p, "redirects.create") && <details className={`${ui.card} admin-disclosure mb-6`}><summary className="admin-editor-summary">+ {t("ux.newRedirect")}</summary><ActionForm action={redirectAction} dict={dict} errorPrefix="redirects.error." submit={t("ux.newRedirect")}><div className="grid gap-4 md:grid-cols-3">{fields()}</div></ActionForm></details>}
    <DataTable locale={p.adminLocale} columns={[t("redirects.from"), t("redirects.to"), t("ux.redirectType"), t("app.status"), t("app.actions")]} filters={[{ value: "active", label: t("ux.active") }, { value: "archived", label: t("app.archived") }]} rows={rows.map((r) => ({
      id: r.id, search: `${r.fromPath} ${r.toPath} ${r.status}`, status: r.archivedAt ? "archived" : "active", archived: !!r.archivedAt, sort: [r.fromPath, r.toPath, r.status], cells: [
        <bdi key="from" className="font-mono text-xs">{r.fromPath}</bdi>, <bdi key="to" className="font-mono text-xs">{r.toPath}</bdi>, <span key="type">{r.status === 301 ? t("redirects.permanent") : t("redirects.temporary")}</span>,
        <span key="status" className={r.archivedAt ? ui.badgeMuted : ui.badge}>{r.archivedAt ? t("app.archived") : t("ux.active")}</span>,
        <details key="actions" className="admin-disclosure min-w-40"><summary className="admin-editor-summary">{can(p, "redirects.edit") ? t("ux.editRedirect") : t("ux.details")}</summary><div className="min-w-64 space-y-4">
          <fieldset disabled={!can(p, "redirects.edit")}><ActionForm action={redirectAction} dict={dict} errorPrefix="redirects.error." submit={t("app.save")} hidden={{ id: r.id }}>{fields(r)}</ActionForm></fieldset>
          {can(p, "redirects.delete") && <ActionForm action={redirectArchiveAction} dict={dict} errorPrefix="redirects.error." submit={r.archivedAt ? t("app.restore") : t("app.archive")} danger={!r.archivedAt} confirm={!r.archivedAt ? t("app.archive") : undefined} hidden={{ id: r.id, archived: r.archivedAt ? "0" : "1" }} />}
        </div></details>,
      ],
    }))} />
  </>;
}
