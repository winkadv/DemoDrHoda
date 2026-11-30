import { adminDict } from "@/i18n/admin";
import { requireUser } from "@/server/rbac/guard";
import { PasswordForm } from "@/components/admin/forms/PasswordForm";

export default async function PasswordPage() {
  const p = await requireUser({ allowPasswordChange: true });
  return <PasswordForm dict={adminDict(p.adminLocale)} forced={p.mustChangePassword} />;
}
