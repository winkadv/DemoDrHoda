import { cookies } from "next/headers";
import { adminT } from "@/i18n/admin";
import { currentPrincipal, LANG_COOKIE_ADMIN } from "@/server/rbac/guard";

/** Every unknown or unauthorized admin URL ends here with status 404 (plan 9.3). */
export default async function AdminNotFound() {
  const p = await currentPrincipal();
  const t = adminT(p?.adminLocale ?? ((await cookies()).get(LANG_COOKIE_ADMIN)?.value === "en" ? "en" : "ar"));
  return <p className="py-20 text-center text-lg">{t("app.notFound")}</p>;
}
