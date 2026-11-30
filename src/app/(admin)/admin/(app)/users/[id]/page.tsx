import { notFound } from "next/navigation";
import { asc, isNull } from "drizzle-orm";
import { adminDate, adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { clinicOptions, getUser } from "@/server/admin/users";
import { resetPasswordAction, saveAccessAction, saveProfileAction, setActiveAction } from "@/server/actions/admin/users";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { AccessFields } from "@/components/admin/AccessFields";
import { Field, PageHeader, ui } from "@/components/admin/ui";

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await authorize("user.view");
  const u = await getUser(db(), (await params).id);
  if (!u) notFound();
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const [roles, clinics] = await Promise.all([db().select().from(s.role).where(isNull(s.role.archivedAt)).orderBy(asc(s.role.createdAt)), clinicOptions(db(), p.adminLocale)]);
  const hidden = { userId: u.id };
  return (
    <>
      <PageHeader title={u.name} />
      <div className="space-y-6">
        <section className={ui.card}>
          <p className="mb-2 text-sm text-brand-ink/70" dir="ltr">{u.username}</p>
          <p className="mb-4 text-sm">{u.disabledAt ? t("users.disabled") : t("users.active")} · {t("users.lastLogin")}: {u.lastLoginAt ? adminDate(p.adminLocale, u.lastLoginAt) : t("users.never")}</p>
          {can(p, "user.edit") && (
            <ActionForm action={saveProfileAction} dict={dict} errorPrefix="users.error." submit={t("users.saveProfile")} hidden={hidden}>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label={t("users.name")}><input className={ui.input} name="name" defaultValue={u.name} required /></Field>
                <Field label={t("users.adminLocale")}>
                  <select className={ui.input} name="adminLocale" defaultValue={u.adminLocale}><option value="ar">{t("app.language.ar")}</option><option value="en">{t("app.language.en")}</option></select>
                </Field>
              </div>
            </ActionForm>
          )}
        </section>
        {can(p, "user.edit") && (
          <section className={ui.card}>
            <ActionForm action={saveAccessAction} dict={dict} errorPrefix="users.error." submit={t("users.saveAccess")} hidden={hidden}>
              <AccessFields dict={dict} roles={roles} clinics={clinics} value={{ roles: u.roles, grants: u.grants }} locale={p.adminLocale} />
            </ActionForm>
          </section>
        )}
        <section className={`${ui.card} flex flex-wrap gap-4`}>
          {can(p, "user.reset_password") && <ActionForm action={resetPasswordAction} dict={dict} errorPrefix="users.error." submit={t("users.resetPassword")} confirm={t("users.resetConfirm")} hidden={hidden} />}
          {can(p, "user.deactivate") && (u.disabledAt
            ? <ActionForm action={setActiveAction} dict={dict} errorPrefix="users.error." submit={t("users.reactivate")} hidden={{ ...hidden, active: "1" }} />
            : <ActionForm action={setActiveAction} dict={dict} errorPrefix="users.error." submit={t("users.deactivate")} danger confirm={t("users.deactivateConfirm")} hidden={{ ...hidden, active: "0" }} />)}
        </section>
      </div>
    </>
  );
}
