import Link from "next/link";
import { adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader, ui } from "@/components/admin/ui";
import { listRoles } from "@/server/auth/roles";

export default async function AdminListPage() {
  const p = await authorize("role.view");
  const t = adminT(p.adminLocale);
  const rows = await listRoles(db());
  return <>
    <PageHeader title={t("roles.title")} description={t("ux.rolesIntro")} actions={can(p, "role.create") && <Link className={ui.btn} href="/admin/roles/new">+ {t("roles.new")}</Link>} />
    <DataTable locale={p.adminLocale} columns={[t("users.roles"), t("roles.permissions"), t("roles.members"), t("app.actions")]} rows={rows.map((r) => ({ id: r.id, search: `${r.name.ar} ${r.name.en} ${r.key}`, sort: [r.name[p.adminLocale], r.permissions.length, r.members], cells: [<div key="name"><Link href={`/admin/roles/${r.id}`} className={ui.link}>{r.name[p.adminLocale]}</Link>{r.isSystem && <span className={`${ui.badgeMuted} ms-2`}>{t("roles.system")}</span>}</div>, r.permissions.length.toLocaleString(p.adminLocale === "ar" ? "ar-EG" : "en-GB"), r.members.toLocaleString(p.adminLocale === "ar" ? "ar-EG" : "en-GB"), <Link key="open" href={`/admin/roles/${r.id}`} className={ui.btnGhost}>{t("home.open")}</Link>] }))} />
  </>;
}
