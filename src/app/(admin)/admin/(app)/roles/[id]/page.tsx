import { notFound } from "next/navigation";
import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { listRoles } from "@/server/auth/roles";
import { archiveRoleAction, updateRoleAction } from "@/server/actions/admin/users";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { PermissionFields } from "@/components/admin/AccessFields";
import { Field, PageHeader, ui } from "@/components/admin/ui";

export default async function RolePage({ params }: { params: Promise<{ id: string }> }) {
  const p = await authorize("role.view");
  const id = (await params).id;
  const role = (await listRoles(db())).find((r) => r.id === id);
  if (!role) notFound();
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const selected = role.permissions.map((x) => ({ permission: x, clinicId: null }));
  const editable = !role.isSystem && can(p, "role.edit");
  return (
    <>
      <PageHeader title={role.name[p.adminLocale]} />
      <div className={`${ui.card} space-y-4`}>
        {role.isSystem && <p className={ui.badgeMuted}>{t("roles.system")}</p>}
        {editable ? (
          <ActionForm action={updateRoleAction} dict={dict} errorPrefix="roles.error." submit={t("roles.save")} hidden={{ roleId: role.id }}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={t("roles.nameEn")}><input className={ui.input} name="nameEn" defaultValue={role.name.en} required dir="ltr" /></Field>
              <Field label={t("roles.nameAr")}><input className={ui.input} name="nameAr" defaultValue={role.name.ar} required dir="rtl" /></Field>
            </div>
            <PermissionFields dict={dict} selected={selected} clinics={[]} withScope={false} />
          </ActionForm>
        ) : (
          <fieldset disabled><PermissionFields dict={dict} selected={selected} clinics={[]} withScope={false} /></fieldset>
        )}
        {!role.isSystem && can(p, "role.delete") && <ActionForm action={archiveRoleAction} dict={dict} errorPrefix="roles.error." submit={t("app.archive")} danger confirm={t("app.archive")} hidden={{ roleId: role.id }} />}
      </div>
    </>
  );
}
