import { asc, isNull } from "drizzle-orm";
import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { authorize } from "@/server/rbac/guard";
import { clinicOptions } from "@/server/admin/users";
import { createUserAction } from "@/server/actions/admin/users";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { AccessFields } from "@/components/admin/AccessFields";
import { Field, PageHeader, ui } from "@/components/admin/ui";

export default async function NewUserPage() {
  const p = await authorize("user.create");
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const [roles, clinics] = await Promise.all([db().select().from(s.role).where(isNull(s.role.archivedAt)).orderBy(asc(s.role.createdAt)), clinicOptions(db(), p.adminLocale)]);
  return (
    <>
      <PageHeader title={t("users.new")} />
      <div className={ui.card}>
        <ActionForm action={createUserAction} dict={dict} errorPrefix="users.error." submit={t("users.create")}>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label={t("users.name")}><input className={ui.input} name="name" required /></Field>
            <Field label={t("users.username")} hint={t("users.usernameHint")}><input className={ui.input} name="username" required dir="ltr" autoCapitalize="none" /></Field>
            <Field label={t("users.adminLocale")}>
              <select className={ui.input} name="adminLocale" defaultValue={p.adminLocale}><option value="ar">{t("app.language.ar")}</option><option value="en">{t("app.language.en")}</option></select>
            </Field>
          </div>
          <p className={ui.hint}>{t("users.noRoles")}</p>
          <AccessFields dict={dict} roles={roles} clinics={clinics} value={{ roles: [], grants: [] }} locale={p.adminLocale} />
        </ActionForm>
      </div>
    </>
  );
}
