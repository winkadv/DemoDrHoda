import { adminT, type AdminLocale, type AdminKey } from "@/i18n/admin";

const modules: Record<string, AdminKey> = { booking: "nav.booking", lead: "nav.lead", article: "nav.article", testimonial: "nav.testimonial", faq: "nav.faq", user: "nav.user", owner: "nav.user", role: "nav.role", page: "nav.page", clinic: "nav.clinic", redirect: "nav.redirects", media: "nav.media", quiz: "nav.quiz", settings: "nav.settings", technique: "nav.technique", nav: "nav.menus", section: "nav.sections", process: "nav.process" };
export function activityLabel(action: string, locale: AdminLocale) {
  const t = adminT(locale);
  const auth: Record<string, AdminKey> = { "auth.signed_in": "design.signedIn", "auth.failed": "design.signInFailed", "auth.password_changed": "design.passwordChanged", "owner.password_reset": "design.ownerReset", "auth.signed_out": "design.signedOut" };
  if (auth[action]) return t(auth[action]);
  const [module = "", verb = ""] = action.split(".");
  const verbs = ["updated", "created", "status", "note", "archived", "restored", "published", "unpublished"];
  return modules[module] && verbs.includes(verb) ? `${t(modules[module])} · ${t(`ux.action.${verb}` as AdminKey)}` : action.replaceAll("_", " ").replaceAll(".", " · ");
}
