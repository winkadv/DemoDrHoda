import { adminDate, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader } from "@/components/admin/ui";
import { auditEntries } from "@/server/admin/users";
import { activityLabel } from "@/components/admin/ActivityLabel";

export default async function AdminListPage() {
  const p = await authorize("audit.view");
  const t = adminT(p.adminLocale);
  const rows = await auditEntries(db());
  return <>
    <PageHeader title={t("audit.title")} description={t("ux.auditIntro")} />
    <DataTable locale={p.adminLocale} columns={[t("audit.when"), t("audit.actor"), t("audit.action"), t("audit.entity")]} rows={rows.map((r) => ({ id: r.id, search: `${r.actorName ?? ""} ${r.action} ${r.entityType} ${activityLabel(r.action, p.adminLocale)}`, sort: [r.createdAt.getTime(), r.actorName ?? "", r.action, r.entityType], cells: [adminDate(p.adminLocale, r.createdAt), r.actorName ?? t("ux.system"), <span key="action" title={r.action}>{activityLabel(r.action, p.adminLocale)}</span>, <bdi key="entity">{r.entityType.replaceAll("_", " ")}</bdi>] }))} />
  </>;
}
