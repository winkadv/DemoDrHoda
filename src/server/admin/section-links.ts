import { adminT, type AdminKey } from "@/i18n/admin";
import { can, type Principal } from "@/server/rbac/principal";
import type { Permission } from "@/server/rbac/permissions";

/** The introduction belongs to the homepage; the underlying records have their own authorized editor. */
export function sectionContentLink(principal: Principal, type: string) {
  const destinations: Record<string, { permission: Permission; href: string; label: AdminKey }> = {
    index: { permission: "technique.view", href: "/admin/techniques", label: "nav.technique" },
    compare: { permission: "technique.view", href: "/admin/techniques", label: "nav.technique" },
    quiz: { permission: "quiz.view", href: "/admin/quiz", label: "nav.quiz" },
    process: { permission: "process.view", href: "/admin/process", label: "nav.process" },
    results: { permission: "testimonial.view", href: "/admin/testimonials", label: "nav.testimonial" },
    clinics: { permission: "clinic.view", href: "/admin/clinics", label: "nav.clinic" },
    journal: { permission: "article.view", href: "/admin/articles", label: "nav.article" },
    faq: { permission: "faq.view", href: "/admin/faqs", label: "nav.faq" },
  };
  const target = destinations[type];
  return target && can(principal, target.permission) ? { href: target.href, label: adminT(principal.adminLocale)(target.label) } : undefined;
}
