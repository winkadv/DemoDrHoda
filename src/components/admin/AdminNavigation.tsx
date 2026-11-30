"use client";

import { useState } from "react";
import { NavGroup, NavLink } from "./NavLink";
import { adminT, type AdminLocale } from "@/i18n/admin";

export type NavigationGroup = { label: string; primary: boolean; links: { href: string; label: string }[] };

export function AdminNavigation({ groups, locale }: { groups: NavigationGroup[]; locale: AdminLocale }) {
  const [query, setQuery] = useState("");
  const t = adminT(locale);
  const visible = groups.map((group) => ({ ...group, links: group.links.filter((link) => link.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) })).filter((group) => group.links.length);
  return <details className="admin-navigation">
    <summary>{t("ux.navigation")}</summary>
    <nav aria-label={t("app.brand")}>
      <label className="admin-nav-search"><span className="sr-only">{t("design.findSection")}</span><input type="search" className="admin-input" placeholder={t("design.findSection")} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      {visible.map((group) => <NavGroup key={`${group.label}-${Boolean(query)}`} label={group.label} paths={group.links.map((link) => link.href)} defaultOpen={group.primary || Boolean(query)}>{group.links.map((link) => <NavLink key={link.href} {...link} />)}</NavGroup>)}
      {!visible.length && <p className="admin-hint px-3">{t("ux.noResults")}</p>}
      <div className="admin-nav-account"><NavLink href="/admin/account" label={t("nav.account")} /></div>
    </nav>
  </details>;
}
