import Link from "next/link";
import { adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { ContentBadges } from "@/components/admin/Status";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader, ui } from "@/components/admin/ui";
import { listFaqsAdmin } from "@/server/admin/content";

export default async function AdminListPage() {
  const p = await authorize("faq.view");
  const t = adminT(p.adminLocale);
  const rows = await listFaqsAdmin(db());
  return <>
    <PageHeader title={t("faq.title")} description={t("ux.faqsIntro")} actions={can(p, "faq.create") && <Link className={ui.btn} href="/admin/faqs/new">+ {t("faq.new")}</Link>} />
    <DataTable locale={p.adminLocale} columns={[t("faq.question"), t("content.sort"), t("app.status"), t("app.actions")]} filters={[{ value: "published", label: t("app.published") }, { value: "draft", label: t("app.draft") }, { value: "archived", label: t("app.archived") }]} rows={rows.map((f) => { const tr = f[p.adminLocale] ?? f.ar ?? f.en; const title = tr?.question ?? f.id; return { id: f.id, search: title, status: f.archivedAt ? "archived" : tr?.status === "published" ? "published" : "draft", archived: !!f.archivedAt, sort: [title, f.sort], cells: [<Link key="title" href={`/admin/faqs/${f.id}`} className={ui.link}>{title}</Link>, f.sort, <ContentBadges key="status" t={t} published={tr?.status === "published"} archived={!!f.archivedAt} />, <Link key="edit" href={`/admin/faqs/${f.id}`} className={ui.btnGhost}>{t("home.open")}</Link>] }; })} />
  </>;
}
