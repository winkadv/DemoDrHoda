import Link from "next/link";
import { adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader, ui } from "@/components/admin/ui";
import { seoHealth } from "@/server/admin/health";

export default async function AdminListPage() {
  const p = await authorize("seo.view");
  const t = adminT(p.adminLocale);
  const rows = await seoHealth(db());
  return <>
    <PageHeader title={t("health.title")} description={t("ux.seoIntro")} />
    <DataTable locale={p.adminLocale} columns={[t("app.status"), t("booking.locale"), t("ux.details"), t("app.actions")]} rows={rows.map((i, n) => ({ id: String(n), search: `${i.kind} ${i.detail} ${i.entity}`, cells: [<span key="issue" data-issue={i.kind} className={i.kind === "samplePublished" ? ui.badgeWarn : ui.badgeMuted}>{t(`health.kind.${i.kind}` as import("@/i18n/admin").AdminKey)}</span>, i.locale ? t(`app.language.${i.locale}`) : "—", i.detail, <Link key="fix" className={ui.btnGhost} href={i.href}>{t("health.fix")}</Link>] }))} />
  </>;
}
