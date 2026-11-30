import Link from "next/link";
import { adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { listPagesAdmin } from "@/server/admin/content";
import { DataTable } from "@/components/admin/DataTable";
import { PageHeader, ui } from "@/components/admin/ui";

export default async function PagesAdminPage() {
  const p = await authorize("page.view");
  const t = adminT(p.adminLocale);
  const pages = await listPagesAdmin(db());
  return <>
    <PageHeader title={t("pages.title")} description={t("ux.pagesIntro")} actions={<Link href="/admin/sections" className={ui.btnGhost}>{t("sections.title")}</Link>} />
    <DataTable locale={p.adminLocale} columns={[t("pages.pageTitle"), t("ux.translations"), t("ux.visibility"), t("app.actions")]} filters={[{ value: "visible", label: t("ux.indexed") }, { value: "hidden", label: t("ux.notIndexed") }]} rows={pages.map((pg) => {
      const tr = pg[p.adminLocale];
      const title = tr?.title ?? pg.ar?.title ?? pg.en?.title ?? pg.key;
      return { id: pg.id, search: `${pg.key} ${pg.ar?.title ?? ""} ${pg.en?.title ?? ""}`, status: tr?.noindex ? "hidden" : "visible", sort: [title], cells: [
        <div key="title"><Link href={`/admin/pages/${pg.key}`} className={ui.link}>{title}</Link></div>,
        <div key="translations" className="flex gap-2">{(["ar", "en"] as const).map((l) => <span key={l} className={pg[l] ? ui.badge : ui.badgeWarn}>{t(`app.language.${l}`)}{!pg[l] && ` ? ${t("ux.missing")}`}</span>)}</div>,
        <span key="visibility" className={tr?.noindex ? ui.badgeMuted : ui.badge}>{tr?.noindex ? t("ux.notIndexed") : t("ux.indexed")}</span>,
        <Link key="edit" className={ui.btnGhost} href={`/admin/pages/${pg.key}`}>{t("ux.pageContent")}</Link>,
      ] };
    })} />
  </>;
}
