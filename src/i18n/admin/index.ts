import { ar } from "./ar";
import { en, type AdminKey } from "./en";

export type AdminLocale = "ar" | "en";
export type { AdminKey };
export const adminDict = (l: AdminLocale): Record<AdminKey, string> => (l === "en" ? en : ar);

/** Translator for the admin: t("users.title"), t("home.welcome", { name }). Arabic uses Arabic-Indic digits in numbers passed in. */
export function adminT(l: AdminLocale) {
  const d = adminDict(l);
  return (key: AdminKey, vars?: Record<string, string | number>) =>
    d[key].replace(/\{(\w+)\}/g, (m, k: string) => (vars && k in vars ? (typeof vars[k] === "number" && l === "ar" ? (vars[k] as number).toLocaleString("ar-EG") : String(vars[k])) : m));
}
export type AdminTranslator = ReturnType<typeof adminT>;

/** Dates in Africa/Cairo, digits per admin language (plan 9.1). */
export function adminDate(l: AdminLocale, d: Date | string | null | undefined, withTime = true) {
  if (!d) return "";
  return new Intl.DateTimeFormat(l === "ar" ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", ...(withTime ? { timeStyle: "short" } : {}) }).format(new Date(d));
}
