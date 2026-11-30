import Link from "next/link";
import { adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader, ui } from "@/components/admin/ui";
import { listClinicsAdmin } from "@/server/admin/clinics";

export default async function AdminListPage() {
  const p = await authorize("clinic.view");
  const t = adminT(p.adminLocale);
  const rows = await listClinicsAdmin(db(), p, p.adminLocale);
  return <>
    <PageHeader title={t("clinic.title")} description={t("ux.clinicsIntro")} />
    <DataTable locale={p.adminLocale} columns={[t("clinic.shortName"), t("clinic.phone"), t("clinic.whatsapp"), t("app.actions")]} rows={rows.map((c) => ({ id: c.id, search: `${c.name} ${c.phone ?? ""} ${c.whatsapp ?? ""}`, sort: [c.name], cells: [<Link key="name" href={`/admin/clinics/${c.id}`} className={ui.link}>{c.name}</Link>, c.phone ? <a key="phone" href={`tel:${c.phone}`} dir="ltr">{c.phone}</a> : "—", <bdi key="wa">{c.whatsapp ?? "—"}</bdi>, <Link key="edit" href={`/admin/clinics/${c.id}`} className={ui.btnGhost}>{t("home.open")}</Link>] }))} />
  </>;
}
