import type { ReactNode } from "react";
import type { Principal } from "@/server/rbac/principal";
import { can } from "@/server/rbac/principal";
import type { Permission } from "@/server/rbac/permissions";
import { adminT, type AdminKey } from "@/i18n/admin";
import { signOutAction, switchLanguageAction } from "@/server/actions/admin/session";
import { AdminNavigation } from "./AdminNavigation";
import { Breadcrumbs } from "./Breadcrumbs";
import Link from "next/link";

/** Navigation entries; each is shown only with its view permission (cosmetic: pages enforce too). */
const NAV: { href: string; key: AdminKey; permission: Permission | null }[] = [
  { href: "/admin", key: "nav.dashboard", permission: null },
  { href: "/admin/bookings", key: "nav.booking", permission: "booking.view" },
  { href: "/admin/leads", key: "nav.lead", permission: "lead.view" },
  { href: "/admin/clinics", key: "nav.clinic", permission: "clinic.view" },
  { href: "/admin/settings", key: "nav.settings", permission: "settings.view" },
  { href: "/admin/sections", key: "nav.sections", permission: "page.view" },
  { href: "/admin/techniques", key: "nav.technique", permission: "technique.view" },
  { href: "/admin/process", key: "nav.process", permission: "process.view" },
  { href: "/admin/quiz", key: "nav.quiz", permission: "quiz.view" },
  { href: "/admin/results", key: "nav.result", permission: "result.view" },
  { href: "/admin/testimonials", key: "nav.testimonial", permission: "testimonial.view" },
  { href: "/admin/articles", key: "nav.article", permission: "article.view" },
  { href: "/admin/faqs", key: "nav.faq", permission: "faq.view" },
  { href: "/admin/media", key: "nav.media", permission: "media.view" },
  { href: "/admin/pages", key: "nav.page", permission: "page.view" },
  { href: "/admin/ui-strings", key: "nav.ui_strings", permission: "ui_strings.view" },
  { href: "/admin/menus", key: "nav.menus", permission: "nav.view" },
  { href: "/admin/redirects", key: "nav.redirects", permission: "redirects.view" },
  { href: "/admin/seo", key: "nav.seo", permission: "seo.view" },
  { href: "/admin/users", key: "nav.user", permission: "user.view" },
  { href: "/admin/roles", key: "nav.role", permission: "role.view" },
  { href: "/admin/audit", key: "nav.audit", permission: "audit.view" },
  { href: "/admin/account", key: "nav.account", permission: null },
];

export function AdminShell({ principal, children }: { principal: Principal; children: ReactNode }) {
  const t = adminT(principal.adminLocale);
  const items = NAV.filter((n) => n.permission === null || can(principal, n.permission));
  const groups: { key: AdminKey; paths: string[] }[] = [
    { key: "ux.operations", paths: ["/admin", "/admin/bookings", "/admin/leads", "/admin/clinics"] },
    { key: "ux.content", paths: ["/admin/pages", "/admin/sections", "/admin/articles", "/admin/techniques", "/admin/results", "/admin/testimonials", "/admin/faqs", "/admin/media", "/admin/process", "/admin/quiz"] },
    { key: "ux.website", paths: ["/admin/settings", "/admin/menus", "/admin/ui-strings", "/admin/seo", "/admin/redirects"] },
    { key: "ux.team", paths: ["/admin/users", "/admin/roles", "/admin/audit"] },
  ];
  return (
    <div className="admin-shell">
      <a className="admin-skip" href="#admin-content">{t("ux.skip")}</a>
      <aside className="admin-sidebar">
        <Link href="/admin" className="admin-brand"><span className="admin-brand-mark" aria-hidden="true">{t("ux.brandMark")}</span><span>{t("ux.brandName")}<small>{t("ux.clinicAdmin")}</small></span></Link>
        <AdminNavigation locale={principal.adminLocale} groups={groups.map((group) => ({ label: t(group.key), primary: group.key === "ux.operations", links: group.paths.flatMap((path) => items.filter((n) => n.href === path)).map((n) => ({ href: n.href, label: t(n.key) })) })).filter((group) => group.links.length)} />
        <Link href="/admin/account" className="admin-sidebar-profile"><span className="admin-avatar" aria-hidden="true">{principal.name.trim().slice(0, 1)}</span><span>{principal.name}<small>{t("nav.account")}</small></span></Link>
      </aside>
      <div className="admin-workspace">
        <header className="admin-topbar">
          <Breadcrumbs locale={principal.adminLocale} />
          <div className="admin-topbar-actions">
            <Link href={`/${principal.adminLocale}`} target="_blank" className="admin-site-link">{t("ux.visitSite")} <span className="admin-arrow" aria-hidden="true" /></Link>
            <Link href="/admin/account" className="admin-profile">{principal.name}</Link>
            <form action={switchLanguageAction}><button type="submit" lang={principal.adminLocale === "ar" ? "en" : "ar"}>{t("app.language")}</button></form>
            <form action={signOutAction}><button type="submit">{t("app.signOut")}</button></form>
          </div>
        </header>
        <main id="admin-content" className="admin-main">{children}</main>
      </div>
    </div>
  );
}
