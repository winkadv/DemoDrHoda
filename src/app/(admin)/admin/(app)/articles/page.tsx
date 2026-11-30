import Link from "next/link";
import { adminDate, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { ContentBadges } from "@/components/admin/Status";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader, ui } from "@/components/admin/ui";
import { articleCategories, listArticlesAdmin } from "@/server/admin/content";

export default async function AdminListPage() {
  const p = await authorize("article.view");
  const t = adminT(p.adminLocale);
  const [rows, cats] = await Promise.all([listArticlesAdmin(db()), articleCategories(db())]);
  return <>
    <PageHeader title={t("article.title")} description={t("ux.articlesIntro")} actions={can(p, "article.create") && <Link className={ui.btn} href="/admin/articles/new">+ {t("article.new")}</Link>} />
    <DataTable locale={p.adminLocale} columns={[t("article.heading"), t("article.category"), t("app.status"), t("app.date"), t("app.actions")]} filters={[{ value: "published", label: t("app.published") }, { value: "draft", label: t("app.draft") }, { value: "archived", label: t("app.archived") }]} rows={rows.map((a) => { const tr = a[p.adminLocale] ?? a.ar ?? a.en; const title = tr?.title ?? a.id; const category = cats.find((c) => c.key === a.categoryKey)?.name[p.adminLocale] ?? a.categoryKey; return { id: a.id, search: `${title} ${category}`, status: a.archivedAt ? "archived" : tr?.status === "published" ? "published" : "draft", archived: !!a.archivedAt, sort: [title, category, tr?.status ?? "", (tr?.publishedAt ?? a.createdAt).getTime()], cells: [<Link key="title" className={ui.link} href={`/admin/articles/${a.id}`}>{title}</Link>, category, <ContentBadges key="status" t={t} published={tr?.status === "published"} sample={a.isSample} archived={!!a.archivedAt} />, adminDate(p.adminLocale, tr?.publishedAt ?? a.createdAt, false), <Link key="edit" className={ui.btnGhost} href={`/admin/articles/${a.id}`}>{t("home.open")}</Link>] }; })} />
  </>;
}
