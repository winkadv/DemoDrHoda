import Link from "next/link";
import { adminDate, adminT, type AdminKey } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { requireUser } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { overview } from "@/server/admin/stats";
import { Message, PageHeader, ui } from "@/components/admin/ui";
import { activityLabel } from "@/components/admin/ActivityLabel";
import { BookingTrend } from "@/components/admin/BookingTrend";

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  const p = await requireUser();
  const t = adminT(p.adminLocale);
  const stats = await overview(db(), p);
  const n = (v: number) => v.toLocaleString(p.adminLocale === "ar" ? "ar-EG" : "en-GB");
  const metrics = [
    ...(stats.workload ? [
      { label: t("ux.followUp"), value: (stats.workload.new ?? 0) + (stats.workload.contacted ?? 0), hint: t("ux.followUpHint"), href: "/admin/bookings?status=follow-up" },
      { label: t("ux.today"), value: stats.summary?.today ?? 0, hint: t("ux.todayHint"), href: `/admin/bookings?from=${new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date())}&to=${new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date())}` },
      { label: t("ux.week"), value: stats.summary?.week ?? 0, hint: t("nav.booking"), href: "/admin/bookings" },
    ] : []),
    ...(stats.newLeads !== undefined ? [{ label: t("home.newLeads"), value: stats.newLeads, hint: t("ux.followUp"), href: "/admin/leads?status=new" }] : []),
  ];
  const shortcuts = [
    { permission: "booking.view" as const, href: "/admin/bookings", label: t("nav.booking") },
    { permission: "lead.view" as const, href: "/admin/leads", label: t("nav.lead") },
    { permission: "article.view" as const, href: "/admin/articles", label: t("nav.article") },
    { permission: "page.view" as const, href: "/admin/pages", label: t("nav.page") },
    { permission: "clinic.view" as const, href: "/admin/clinics", label: t("nav.clinic") },
    { permission: "seo.view" as const, href: "/admin/seo", label: t("nav.seo") },
    { permission: "media.view" as const, href: "/admin/media", label: t("nav.media") },
    { permission: "faq.view" as const, href: "/admin/faqs", label: t("nav.faq") },
    { permission: "testimonial.view" as const, href: "/admin/testimonials", label: t("nav.testimonial") },
    { permission: "technique.view" as const, href: "/admin/techniques", label: t("nav.technique") },
    { permission: "process.view" as const, href: "/admin/process", label: t("nav.process") },
    { permission: "quiz.view" as const, href: "/admin/quiz", label: t("nav.quiz") },
    { permission: "settings.view" as const, href: "/admin/settings", label: t("nav.settings") },
    { permission: "nav.view" as const, href: "/admin/menus", label: t("nav.menus") },
    { permission: "ui_strings.view" as const, href: "/admin/ui-strings", label: t("nav.ui_strings") },
    { permission: "redirects.view" as const, href: "/admin/redirects", label: t("nav.redirects") },
    { permission: "user.view" as const, href: "/admin/users", label: t("nav.user") },
    { permission: "role.view" as const, href: "/admin/roles", label: t("nav.role") },
    { permission: "audit.view" as const, href: "/admin/audit", label: t("nav.audit") },
  ].filter((s) => can(p, s.permission)).slice(0, 6);
  const queue = (rows: typeof stats.upcoming, upcoming: boolean) => <section className="admin-table-panel">
    <div className="admin-section-title px-5 pt-5"><div><h2>{upcoming ? t("ux.upcoming") : t("nav.booking")}</h2><p>{upcoming ? t("ux.nextSeven") : t("booking.received")}</p></div><Link href="/admin/bookings" className={ui.link}>{t("ux.openAll")}</Link></div>
    {!rows.length ? <div className="admin-empty"><p>{upcoming ? t("ux.noUpcoming") : t("app.empty")}</p></div> : <div className="admin-table-scroll"><table className={`${ui.table} admin-responsive-table`}><thead><tr><th className={ui.th}>{t("booking.ref")}</th><th className={ui.th}>{t("app.clinic")}</th><th className={ui.th}>{t("booking.requestedDate")}</th><th className={ui.th}>{t("app.status")}</th><th className={ui.th}>{t("app.actions")}</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td className={ui.td}><Link href={`/admin/bookings/${r.id}`} className={ui.link}><bdi>{r.ref}</bdi></Link></td><td className={ui.td} data-label={t("app.clinic")}>{r.clinic}</td><td className={ui.td} data-label={t("booking.requestedDate")}>{adminDate(p.adminLocale, `${r.requestedDate}T12:00:00Z`, false)}</td><td className={ui.td} data-label={t("app.status")}><span className={r.status === "new" ? ui.badgeWarn : r.status === "cancelled" ? "admin-badge admin-badge-cancelled" : ui.badge}>{t(`booking.status.${r.status}` as AdminKey)}</span></td><td className={ui.td}><Link className={ui.link} href={`/admin/bookings/${r.id}`}>{t("home.open")}</Link></td></tr>)}</tbody></table></div>}
  </section>;
  return <>
    <PageHeader title={t("home.title")} description={t("ux.overviewIntro")} actions={stats.workload ? <Link className={ui.btn} href="/admin/bookings?status=follow-up">{t("design.reviewRequest")}</Link> : <span className={ui.hint}>{adminDate(p.adminLocale, new Date(), false)}</span>} />
    {(await searchParams).password === "changed" && <div className="mb-5"><Message kind="ok" text={t("password.done")} /></div>}
    {metrics.length > 0 && <div className="admin-metrics">{metrics.map((m) => <Link key={m.label} href={m.href} className="admin-metric"><span className="admin-metric-label">{m.label}</span><strong className="admin-metric-value">{n(m.value)}</strong><small>{m.hint}</small></Link>)}</div>}
    <div className="admin-overview-grid">
      <div className="space-y-6">
        {stats.requestTrend && <section className={ui.card}><div className="admin-section-title"><div><h2>{t("design.bookingTrend")}</h2><p>{t("design.lastSevenDays")}</p></div><Link className={ui.link} href="/admin/bookings?status=follow-up">{t("ux.followUp")}</Link></div><BookingTrend days={stats.requestTrend} locale={p.adminLocale} /></section>}
        {stats.workload && queue(stats.recent.slice(0, 4), false)}
        {shortcuts.length > 0 && <section className={ui.card}><div className="admin-section-title"><h2>{t("ux.quickLinks")}</h2></div><div className="admin-quicklinks">{shortcuts.slice(0,4).map((item) => <Link key={item.href} href={item.href}>{item.label}<span className="admin-arrow" aria-hidden="true" /></Link>)}</div></section>}
        {!shortcuts.length && !metrics.length && <div className={ui.card}>{t("home.noAccess")}</div>}
      </div>
      <div className="space-y-6">
        {stats.workload && <section className={ui.card}><div className="admin-section-title"><div><h2>{t("ux.upcoming")}</h2><p>{t("ux.nextSeven")}</p></div><Link className={ui.link} href="/admin/bookings">{t("ux.openAll")}</Link></div>{stats.upcoming.length ? stats.upcoming.slice(0,3).map((r) => <Link className="admin-workload-row" key={r.id} href={"/admin/bookings/"+r.id}><span><bdi>{r.ref}</bdi><small className="admin-hint">{r.clinic}</small></span><span className="text-xs">{adminDate(p.adminLocale, r.requestedDate + "T12:00:00Z", false)}</span></Link>) : <p className={ui.hint}>{t("ux.noUpcoming")}</p>}</section>}
        {stats.clinics.length > 0 && <section className={ui.card}><div className="admin-section-title"><div><h2>{t("design.byClinic")}</h2><p>{t("design.allTime")}</p></div></div>{stats.clinics.map((clinic) => <div className="py-3" key={clinic.id}><div className="flex items-center justify-between gap-3 text-sm"><span>{clinic.name}</span><span className="tabular-nums">{n(clinic.total)}</span></div><div className="admin-clinic-bar"><span style={{ width: String(clinic.total / stats.clinics.reduce((sum, c) => sum + c.total, 0) * 100)+"%" }} /></div></div>)}</section>}
        {stats.activity && <section className={ui.card}><div className="admin-section-title"><h2>{t("ux.recentActivity")}</h2><Link className={ui.link} href="/admin/audit">{t("ux.openAll")}</Link></div>{!stats.activity.length ? <p className={ui.hint}>{t("ux.noActivity")}</p> : <ol className="admin-activity">{stats.activity.slice(0,4).map((a) => <li key={a.id}><p>{activityLabel(a.action, p.adminLocale)}</p><small>{a.actorName ?? t("ux.system")} {adminDate(p.adminLocale, a.createdAt)}</small></li>)}</ol>}</section>}
      </div>
    </div>
  </>;
}
