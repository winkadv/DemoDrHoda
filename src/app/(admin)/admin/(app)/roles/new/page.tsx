import { adminDict, adminT } from "@/i18n/admin";
import { authorize } from "@/server/rbac/guard";
import { createRoleAction } from "@/server/actions/admin/users";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { PermissionFields } from "@/components/admin/AccessFields";
import { Field, PageHeader, ui } from "@/components/admin/ui";

export default async function NewRolePage() {
  const p = await authorize("role.create");
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  return (
    <>
      <PageHeader title={t("roles.new")} />
      <div className={ui.card}>
        <ActionForm action={createRoleAction} dict={dict} errorPrefix="roles.error." submit={t("roles.save")}>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label={t("roles.key")} hint={t("roles.keyHint")}><input className={ui.input} name="key" required dir="ltr" /></Field>
            <Field label={t("roles.nameEn")}><input className={ui.input} name="nameEn" required dir="ltr" /></Field>
            <Field label={t("roles.nameAr")}><input className={ui.input} name="nameAr" required dir="rtl" /></Field>
          </div>
          <PermissionFields dict={dict} selected={[]} clinics={[]} withScope={false} />
        </ActionForm>
      </div>
    </>
  );
}
