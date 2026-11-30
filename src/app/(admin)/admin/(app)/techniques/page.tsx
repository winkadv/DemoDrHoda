import Link from "next/link";
import { adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader, ui } from "@/components/admin/ui";
import { listTechniquesAdmin } from "@/server/admin/structure";

export default async function AdminListPage() {
  const p = await authorize("technique.view");
  const t = adminT(p.adminLocale);
  const rows = await listTechniquesAdmin(db());
  return <>
    <PageHeader title={t("technique.title")} description={t("ux.techniquesIntro")} />
    <DataTable locale={p.adminLocale} columns={[t("technique.name"), t("technique.tag"), t("app.actions")]} rows={rows.map((x) => ({ id: x.id, search: `${x.brandName} ${x[p.adminLocale].tag}`, sort: [x.brandName, x[p.adminLocale].tag ?? ""], cells: [<Link key="title" href={`/admin/techniques/${x.id}`} className={ui.link}>{x.brandName}</Link>, x[p.adminLocale].tag, <Link key="open" href={`/admin/techniques/${x.id}`} className={ui.btnGhost}>{t("home.open")}</Link>] }))} />
  </>;
}
