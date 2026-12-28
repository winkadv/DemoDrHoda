"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminT, type AdminKey, type AdminLocale } from "@/i18n/admin";

const names: Record<string, AdminKey> = { bookings: "nav.booking", leads: "nav.lead", clinics: "nav.clinic", articles: "nav.article", faqs: "nav.faq", results: "nav.result", testimonials: "nav.testimonial", media: "nav.media", pages: "nav.page", sections: "nav.sections", techniques: "nav.technique", process: "nav.process", quiz: "nav.quiz", "ui-strings": "nav.ui_strings", menus: "nav.menus", redirects: "nav.redirects", seo: "nav.seo", settings: "nav.settings", users: "nav.user", roles: "nav.role", audit: "nav.audit", account: "nav.account" };
export function Breadcrumbs({ locale }: { locale: AdminLocale }) {
  const path = usePathname().split("/").filter(Boolean);
  const t = adminT(locale);
  const sectionKey = path[1] ? names[path[1]] : undefined;
  return <nav className="admin-breadcrumbs" aria-label={t("ux.breadcrumbs")}><Link href="/admin">{t("nav.dashboard")}</Link>{path[1] && <><span aria-hidden="true">/</span><Link href={`/admin/${path[1]}`}>{sectionKey ? t(sectionKey) : path[1]}</Link></>}{path[2] && <><span aria-hidden="true">/</span><span>{path[2] === "new" ? t("app.create") : t("ux.details")}</span></>}</nav>;
}
