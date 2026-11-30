import Link from "next/link";
import { adminT } from "@/i18n/admin";
import { requireUser } from "@/server/rbac/guard";
import { PageHeader, ui } from "@/components/admin/ui";

export default async function AccountPage() {
  const p = await requireUser();
  const t = adminT(p.adminLocale);
  return (
    <>
      <PageHeader title={t("account.title")} />
      <div className={`${ui.card} space-y-3`}>
        <p>{p.name}</p>
        <p className="text-sm text-brand-ink/70" dir="ltr">{p.username}</p>
        <Link className={ui.btnGhost} href="/admin/password">{t("account.changePassword")}</Link>
      </div>
    </>
  );
}
