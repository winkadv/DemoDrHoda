import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminDict } from "@/i18n/admin";
import { currentPrincipal, LANG_COOKIE_ADMIN } from "@/server/rbac/guard";
import { SignInForm } from "@/components/admin/forms/SignInForm";

export default async function SignInPage() {
  if (await currentPrincipal()) redirect("/admin");
  const lang = (await cookies()).get(LANG_COOKIE_ADMIN)?.value === "en" ? "en" : "ar";
  return <SignInForm dict={adminDict(lang)} />;
}
