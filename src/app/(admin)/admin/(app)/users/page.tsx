import Link from "next/link";
import { adminDate, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader, ui } from "@/components/admin/ui";
import { listUsers } from "@/server/admin/users";

export default async function AdminListPage() {
  const p = await authorize("user.view");
  const t = adminT(p.adminLocale);
  const rows = await listUsers(db());
  return <>
    <PageHeader title={t("users.title")} description={t("ux.staffIntro")} actions={can(p, "user.create") && <Link className={ui.btn} href="/admin/users/new">+ {t("users.new")}</Link>} />
    <DataTable locale={p.adminLocale} columns={[t("users.name"), t("users.roles"), t("users.state"), t("users.lastLogin"), t("app.actions")]} filters={[{ value: "active", label: t("users.active") }, { value: "disabled", label: t("users.disabled") }]} rows={rows.map((u) => ({ id: u.id, search: `${u.name} ${u.username} ${u.roles.map((r) => r.name[p.adminLocale]).join(" ")}`, status: u.disabledAt ? "disabled" : "active", sort: [u.name, u.roles.map((r) => r.name[p.adminLocale]).join(" "), u.disabledAt ? "disabled" : "active", u.lastLoginAt?.getTime() ?? 0], cells: [<div key="name" data-user={u.username}><Link href={`/admin/users/${u.id}`} className={ui.link}>{u.name}</Link><span className={ui.hint} dir="ltr">{u.username}</span></div>, u.roles.map((r) => r.name[p.adminLocale]).join(", ") || t("app.none"), <div key="status" className="flex flex-wrap gap-1"><span className={u.disabledAt ? ui.badgeMuted : ui.badge}>{u.disabledAt ? t("users.disabled") : t("users.active")}</span>{u.mustChangePassword && <span className={ui.badgeWarn}>{t("users.mustChange")}</span>}</div>, u.lastLoginAt ? adminDate(p.adminLocale, u.lastLoginAt) : t("users.never"), <Link key="open" href={`/admin/users/${u.id}`} className={ui.btnGhost}>{t("home.open")}</Link>] }))} />
  </>;
}
