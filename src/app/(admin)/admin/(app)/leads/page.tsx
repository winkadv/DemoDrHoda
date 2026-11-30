import Link from "next/link";
import { adminDate, adminT, type AdminKey } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { piiKeys } from "@/server/request";
import { PAGE } from "@/server/admin/bookings";
import { LEAD_STATUSES, listLeads } from "@/server/admin/leads";
import { StatusEditor } from "@/components/admin/StatusEditor";
import { PageHeader, ui } from "@/components/admin/ui";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; archived?: string; mine?: string }> }) {
  const p = await authorize("lead.view");
  const t = adminT(p.adminLocale);
  const q = await searchParams;
  const page = Math.max(1, Number(q.page) || 1);
  const { rows, total } = await listLeads(db(), p, { status: q.status, page, archived: q.archived === "1", mine: q.mine === "1" }, piiKeys());
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (n: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([, v]) => v)), page: String(n) })}`;
  return (
    <>
      <PageHeader title={t("lead.title")} description={t("ux.leadsIntro")} actions={can(p, "lead.export") && <form action="/admin/leads/export" method="get"><button className={ui.btnGhost} type="submit">{t("booking.export")}</button></form>} />
      <form className={`${ui.card} mb-4 flex flex-wrap items-center gap-3`} method="get">
        <select className={`${ui.input} max-w-xs`} name="status" defaultValue={q.status ?? ""} aria-label={t("app.status")}>
          <option value="">{t("app.status")}: {t("app.all")}</option>
          {LEAD_STATUSES.map((s) => <option key={s} value={s}>{t(`lead.status.${s}` as AdminKey)}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="mine" value="1" defaultChecked={q.mine === "1"} />{t("assign.mine")}</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="archived" value="1" defaultChecked={q.archived === "1"} />{t("booking.showArchived")}</label>
        <button className={ui.btn} type="submit">{t("app.filter")}</button><Link href="/admin/leads" className={ui.link}>{t("ux.reset")}</Link>
      </form>
      <div className="admin-table-panel"><div className="admin-table-toolbar"><span className="font-medium">{t("lead.title")}</span><span role="status" className="admin-result-count">{t("ux.records", { n: total })}</span></div>
        {!rows.length ? <div className="admin-empty"><h2>{t("ux.noResults")}</h2><p>{t("ux.tryFilters")}</p></div> : (
          <div className="admin-table-scroll"><table className={`${ui.table} admin-operational-table`}>
            <thead><tr><th className={ui.th}>{t("lead.phone")}</th><th className={ui.th}>{t("app.status")}</th><th className={ui.th}>{t("booking.locale")}</th><th className={ui.th}>{t("lead.page")}</th><th className={ui.th}>{t("booking.received")}</th><th className={ui.th}>{t("app.actions")}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className={ui.td} data-label={t("lead.phone")}><Link className={ui.link} href={`/admin/leads/${r.id}`}>{r.phone ? <span dir="ltr">{r.phone}</span> : t("booking.hidden")}</Link></td>
                  <td className={ui.td} data-label={t("app.status")}>{can(p, "lead.edit") ? <StatusEditor id={r.id} value={r.status} kind="lead" locale={p.adminLocale} /> : <span className={r.status === "new" ? ui.badgeWarn : ui.badge}>{t(`lead.status.${r.status}` as AdminKey)}</span>} {r.archivedAt && <span className={ui.badgeMuted}>{t("app.archived")}</span>}</td>
                  <td className={ui.td} data-label={t("booking.locale")}>{t(`app.language.${r.locale}` as AdminKey)}</td>
                  <td className={ui.td} data-label={t("lead.page")} dir="ltr">{r.pagePath ?? ""}</td>
                  <td className={ui.td} data-label={t("booking.received")}>{adminDate(p.adminLocale, r.createdAt)}</td><td className={ui.td}><div className="flex gap-2"><Link className={ui.btnGhost} href={`/admin/leads/${r.id}`}>{t("ux.openRequest")}</Link>{r.phone && <a href={`tel:${r.phone}`} className={ui.btnGhost}>{t("booking.call")}</a>}</div></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        {pages > 1 && (
          <nav className="admin-pagination" aria-label={t("app.page", { n: page, total: pages })}>
            {page > 1 && <Link className={ui.link} href={qs(page - 1)}>{t("app.previous")}</Link>}
            <span>{t("app.page", { n: page, total: pages })}</span>
            {page < pages && <Link className={ui.link} href={qs(page + 1)}>{t("app.next")}</Link>}
          </nav>
        )}
      </div>
    </>
  );
}
