import Link from "next/link";
import { adminDate, adminT, type AdminKey } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { piiKeys } from "@/server/request";
import { BOOKING_STATUSES, listBookings, PAGE } from "@/server/admin/bookings";
import { listClinicsAdmin } from "@/server/admin/clinics";
import { bookingWorkload } from "@/server/admin/stats";
import { Field, PageHeader, ui } from "@/components/admin/ui";

type Search = { q?: string; status?: string; clinic?: string; from?: string; to?: string; page?: string; archived?: string; mine?: string };

export default async function BookingsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const p = await authorize("booking.view");
  const t = adminT(p.adminLocale);
  const q = await searchParams;
  const clinics = await listClinicsAdmin(db(), p, p.adminLocale);
  const page = Math.max(1, Math.floor(Number(q.page) || 1));
  const counts = await bookingWorkload(db(), p, { q: q.q, clinicId: q.clinic, from: q.from, to: q.to, mine: q.mine === "1", archived: q.archived === "1" });
  const { rows, total } = await listBookings(db(), p, { q: q.q, status: q.status, clinicId: q.clinic || undefined, from: q.from, to: q.to, page, archived: q.archived === "1", mine: q.mine === "1" }, piiKeys());
  const clinicName = (id: string) => clinics.find((c) => c.id === id)?.name ?? "";
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (n: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([, v]) => v)), page: String(n) })}`;
  return (
    <>
      <PageHeader title={t("booking.title")} description={t("ux.bookingsIntro")} actions={can(p, "booking.export") && <form action="/admin/bookings/export" method="get"><button className={ui.btnGhost} type="submit">{t("booking.export")}</button></form>} />
      <nav className="admin-tabs" aria-label={t("app.status")}>
        <Link className="admin-tab" aria-current={!q.status ? "page" : undefined} href={`?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([k, v]) => k !== "page" && k !== "status" && !!v)) })}`}>{t("app.all")}</Link>
        <Link className="admin-tab" aria-current={q.status === "follow-up" ? "page" : undefined} href={`?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([k, v]) => k !== "page" && !!v)), status: "follow-up" })}`}>{t("ux.followUp")}</Link>
        {BOOKING_STATUSES.map((status) => <Link key={status} className="admin-tab" aria-current={q.status === status ? "page" : undefined} href={`?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([k, v]) => k !== "page" && !!v)), status })}`}>{t(`booking.status.${status}` as AdminKey)} <span className="ms-2 opacity-60">{(counts?.[status] ?? 0).toLocaleString(p.adminLocale === "ar" ? "ar-EG" : "en-GB")}</span></Link>)}
      </nav>
      <form className="admin-booking-filters" method="get">
        {q.status && <input name="status" type="hidden" value={q.status} />}
        <div className="admin-booking-primary-filters">
          <Field label={t("booking.ref")}><input type="search" className={ui.input} name="q" defaultValue={q.q} placeholder={t("design.searchBookings")} /></Field>
          <Field label={t("app.clinic")}><select className={ui.input} name="clinic" defaultValue={q.clinic ?? ""}><option value="">{t("app.allClinics")}</option>{clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <div className="admin-filter-actions"><button className={ui.btn} type="submit">{t("app.filter")}</button><Link className={ui.link} href="/admin/bookings">{t("ux.reset")}</Link></div>
        </div>
        <details className="admin-advanced" open={Boolean(q.from || q.to || q.mine || q.archived)}><summary>{t("ux.moreFilters")}</summary><div className="admin-booking-more">
          <Field label={t("booking.from")}><input className={ui.input} type="date" name="from" defaultValue={q.from} /></Field>
          <Field label={t("booking.to")}><input className={ui.input} type="date" name="to" defaultValue={q.to} /></Field>
          <label className="flex items-center gap-2"><input type="checkbox" name="mine" value="1" defaultChecked={q.mine === "1"} />{t("assign.mine")}</label><label className="flex items-center gap-2"><input type="checkbox" name="archived" value="1" defaultChecked={q.archived === "1"} />{t("booking.showArchived")}</label>
        </div></details>
      </form>
      <div className="admin-table-panel">
        <div className="admin-table-toolbar"><span className="font-medium">{t("booking.title")}</span><span role="status" className="admin-result-count">{t("ux.records", { n: total })}</span></div>
        {!rows.length ? <div className="admin-empty"><h2>{t("ux.noResults")}</h2><p>{t("ux.tryFilters")}</p><Link className={ui.link} href="/admin/bookings">{t("ux.reset")}</Link></div> : (
          <div className="admin-table-scroll"><table className={`${ui.table} admin-operational-table`}>
            <thead><tr><th className={ui.th}>{t("booking.patient")}</th><th className={ui.th}>{t("app.clinic")}</th><th className={ui.th}>{t("booking.requestedDate")}</th><th className={ui.th}>{t("app.status")}</th><th className={ui.th}>{t("app.actions")}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} data-booking={r.ref}>
                  <td className={ui.td} data-label={t("booking.patient")}><Link className="block font-medium admin-link" href={`/admin/bookings/${r.id}`}>{r.name ?? t("booking.hidden")}</Link><span className="admin-hint" dir="ltr">{r.ref}</span>{r.phone && <a href={`tel:${r.phone}`} dir="ltr" className="mt-1 block text-xs text-brand-ink/60">{r.phone}</a>}</td>
                  <td className={ui.td} data-label={t("app.clinic")}>{clinicName(r.clinicId)}</td>
                  <td className={ui.td} data-label={t("booking.requestedDate")}>{adminDate(p.adminLocale, `${r.requestedDate}T12:00:00Z`, false)}<span className="admin-hint">{t("booking.received")}: {adminDate(p.adminLocale, r.createdAt)}</span></td>
                  <td className={ui.td} data-label={t("app.status")}><span className={r.status === "new" || r.status === "contacted" ? ui.badgeWarn : r.status === "cancelled" ? "admin-badge admin-badge-cancelled" : ui.badge}>{t(`booking.status.${r.status}` as AdminKey)}</span> {r.archivedAt && <span className={ui.badgeMuted}>{t("app.archived")}</span>}</td>
                  <td className={ui.td}><Link className={ui.btnGhost} href={`/admin/bookings/${r.id}`}>{t("design.reviewRequest")}</Link></td>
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
