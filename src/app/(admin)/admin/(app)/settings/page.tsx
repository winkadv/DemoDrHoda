import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { settingsForm } from "@/server/admin/settings";
import { contactsAction, templatesAction } from "@/server/actions/admin/operations";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { Field, PageHeader, ui } from "@/components/admin/ui";
import { LanguageFields } from "@/components/admin/LanguageFields";

/** Global contacts and socials (v0.5 decision 3) and the staff WhatsApp templates (v0.6 decision 2). */
export default async function SettingsPage() {
  const p = await authorize("settings.view");
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const { contacts, morePhones, socials, templates } = await settingsForm(db());
  const editable = can(p, "settings.edit");
  return (
    <>
      <PageHeader title={t("settings.title")} />
      <div className="space-y-6">
        <section className={ui.card}>
          <h2 className="mb-1 font-medium">{t("settings.contacts")}</h2>
          <p className={`${ui.hint} mb-4`}>{t("settings.contactsHint")}</p>
          <fieldset disabled={!editable}>
            <ActionForm action={contactsAction} dict={dict} errorPrefix="settings.error." submit={t("app.save")}>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label={t("settings.phone")}><input className={ui.input} name="phone" defaultValue={contacts.phoneE164 ?? ""} dir="ltr" inputMode="tel" /></Field>
                <Field label={t("settings.whatsapp")}><input className={ui.input} name="whatsapp" defaultValue={contacts.whatsappE164 ?? ""} dir="ltr" inputMode="tel" /></Field>
                <Field label={t("settings.morePhones")} hint={t("settings.morePhonesHint")}><textarea className={ui.input} name="morePhones" rows={3} defaultValue={morePhones.join("\n")} dir="ltr" /></Field>
              </div>
              <details className="admin-advanced"><summary>{t("settings.socials")}</summary><Field label={t("settings.socials")} hint={t("settings.socialsHint")}>
                <div className="space-y-2">
                  {socials.map((x) => (
                    <div key={x.name} className="grid grid-cols-[120px_1fr] items-center gap-2">
                      <input type="hidden" name="socialName" value={x.name} />
                      <span className="text-sm">{x.name}</span>
                      <input className={ui.input} name="socialUrl" defaultValue={x.url ?? ""} dir="ltr" type="url" aria-label={x.name} />
                    </div>
                  ))}
                </div>
              </Field></details>
            </ActionForm>
          </fieldset>
        </section>
        <details className={`${ui.card} admin-disclosure`}>
          <summary className="admin-editor-summary">{t("settings.templates")}</summary>
          <p className={`${ui.hint} mb-4`}>{t("settings.templatesHint")}</p>
          <fieldset disabled={!editable}>
            <ActionForm action={templatesAction} dict={dict} errorPrefix="settings.error." submit={t("app.save")}>
              <LanguageFields locale={p.adminLocale} ar={<div className="space-y-4">
                <Field label={t("settings.templateBookingAr")}><textarea className={ui.input} name="bookingAr" rows={5} defaultValue={templates.booking.ar} dir="rtl" /></Field>
                <Field label={t("settings.templateLeadAr")}><textarea className={ui.input} name="leadAr" rows={4} defaultValue={templates.lead.ar} dir="rtl" /></Field>
              </div>} en={<div className="space-y-4">
                <Field label={t("settings.templateBookingEn")}><textarea className={ui.input} name="bookingEn" rows={5} defaultValue={templates.booking.en} dir="ltr" /></Field>
                <Field label={t("settings.templateLeadEn")}><textarea className={ui.input} name="leadEn" rows={4} defaultValue={templates.lead.en} dir="ltr" /></Field>
              </div>} />
            </ActionForm>
          </fieldset>
        </details>
      </div>
    </>
  );
}
