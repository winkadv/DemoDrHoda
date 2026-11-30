import Link from "next/link";
import { adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { ContentBadges } from "@/components/admin/Status";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader, ui } from "@/components/admin/ui";
import { listTestimonialsAdmin } from "@/server/admin/content";

export default async function AdminListPage() {
  const p = await authorize("testimonial.view");
  const t = adminT(p.adminLocale);
  const rows = await listTestimonialsAdmin(db());
  return <>
    <PageHeader title={t("testimonial.title")} description={t("ux.reviewsIntro")} actions={can(p, "testimonial.create") && <Link className={ui.btn} href="/admin/testimonials/new">+ {t("testimonial.new")}</Link>} />
    <DataTable locale={p.adminLocale} columns={[t("testimonial.name"), t("testimonial.quote"), t("testimonial.technique"), t("app.status"), t("app.actions")]} filters={[{ value: "published", label: t("app.published") }, { value: "draft", label: t("app.draft") }, { value: "archived", label: t("app.archived") }]} rows={rows.map(({ t: r, brand }) => ({ id: r.id, search: `${r.displayName[p.adminLocale]} ${r.quote[p.adminLocale]} ${brand ?? ""}`, status: r.archivedAt ? "archived" : r.status, archived: !!r.archivedAt, sort: [r.displayName[p.adminLocale], r.quote[p.adminLocale], brand ?? "", r.status], cells: [<Link key="name" href={`/admin/testimonials/${r.id}`} className={ui.link}>{r.displayName[p.adminLocale]}</Link>, r.quote[p.adminLocale].slice(0, 110), brand ?? "—", <ContentBadges key="status" t={t} published={r.status === "published"} sample={r.isSample} archived={!!r.archivedAt} />, <Link key="edit" href={`/admin/testimonials/${r.id}`} className={ui.btnGhost}>{t("home.open")}</Link>] }))} />
  </>;
}
