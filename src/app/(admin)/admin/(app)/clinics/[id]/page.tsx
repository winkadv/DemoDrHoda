import { LanguageFields } from "@/components/admin/LanguageFields";
import { notFound } from "next/navigation";
import { adminDate, adminDict, adminT, type AdminKey } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { getClinicAdmin } from "@/server/admin/clinics";
import { clinicContactsAction, clinicDetailsAction, clinicHoursAction, closureAddAction, closureArchiveAction } from "@/server/actions/admin/operations";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { Field, PageHeader, ui } from "@/components/admin/ui";

const FIELDS = ["name", "shortName", "subLabel", "description", "address", "daysLabel", "hoursLabel"] as const;

export default async function ClinicAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await authorize("clinic.view");
  const c = await getClinicAdmin(db(), p, (await params).id);
  if (!c) notFound();
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const hidden = { id: c.id };
  const hhmm = (v: string) => v.slice(0, 5);
  return (
    <>
      <PageHeader title={c[p.adminLocale].shortName} />
      <div className="space-y-6">
        <section className={ui.card}>
          <h2 className="mb-1 font-medium">{t("clinic.contacts")}</h2>
          <p className={`${ui.hint} mb-4`}>{t("clinic.contactsHint")}</p>
          <fieldset disabled={!can(p, "clinic.edit_contacts", c.id)}>
            <ActionForm action={clinicContactsAction} dict={dict} errorPrefix="clinic.error." submit={t("app.save")} hidden={hidden}>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label={t("clinic.phone")}><input className={ui.input} name="phone" defaultValue={c.phoneE164 ?? ""} dir="ltr" inputMode="tel" /></Field>
                <Field label={t("clinic.whatsapp")}><input className={ui.input} name="whatsapp" defaultValue={c.whatsappE164 ?? ""} dir="ltr" inputMode="tel" /></Field>
                <Field label={t("clinic.mapUrl")}><input className={ui.input} name="mapUrl" defaultValue={c.mapUrl ?? ""} dir="ltr" type="url" /></Field>
                <Field label={t("clinic.gbpUrl")}><input className={ui.input} name="gbpUrl" defaultValue={c.gbpUrl ?? ""} dir="ltr" type="url" /></Field>
                <Field label={t("clinic.lat")}><input className={ui.input} name="lat" type="number" step="any" min={-90} max={90} defaultValue={c.lat ?? ""} dir="ltr" /></Field>
                <Field label={t("clinic.lng")}><input className={ui.input} name="lng" type="number" step="any" min={-180} max={180} defaultValue={c.lng ?? ""} dir="ltr" /></Field>
              </div>
            </ActionForm>
          </fieldset>
        </section>

        <section className={ui.card}>
          <h2 className="mb-1 font-medium">{t("clinic.hours")}</h2>
          <p className={`${ui.hint} mb-4`}>{t("clinic.hoursHint")}</p>
          <fieldset disabled={!can(p, "clinic.edit_hours", c.id)}>
            <ActionForm action={clinicHoursAction} dict={dict} errorPrefix="clinic.error." submit={t("app.save")} hidden={hidden}>
              <div className="space-y-2">
                {[6, 0, 1, 2, 3, 4, 5].map((d) => {
                  const h = c.hours.find((x) => x.weekday === d);
                  return (
                    <div key={d} className="flex flex-wrap items-center gap-3 text-sm">
                      <label className="flex w-32 items-center gap-2"><input type="checkbox" name={`day:${d}`} defaultChecked={!!h} />{t(`weekday.${d}` as AdminKey)}</label>
                      <input className="rounded-md border border-brand/25 px-2 py-1" type="time" name={`opens:${d}`} defaultValue={h ? hhmm(String(h.opensAt)) : "14:00"} aria-label={t("clinic.opens")} />
                      <input className="rounded-md border border-brand/25 px-2 py-1" type="time" name={`closes:${d}`} defaultValue={h ? hhmm(String(h.closesAt)) : "22:00"} aria-label={t("clinic.closes")} />
                    </div>
                  );
                })}
              </div>
            </ActionForm>
          </fieldset>
          <h3 className="mb-2 mt-6 font-medium">{t("clinic.closures")}</h3>
          <ul className="mb-3 space-y-2 text-sm">
            {c.closures.map((cl) => (
              <li key={cl.id} className="flex flex-wrap items-center gap-3">
                <span>{adminDate(p.adminLocale, `${cl.date}T12:00:00Z`, false)}</span>
                <span className="text-brand-ink/60">{cl.reason?.[p.adminLocale] ?? ""}</span>
                {can(p, "clinic.edit_hours", c.id) && <ActionForm action={closureArchiveAction} dict={dict} errorPrefix="clinic.error." submit={t("app.archive")} danger className="inline" hidden={{ clinicId: c.id, closureId: cl.id }} />}
              </li>
            ))}
          </ul>
          {can(p, "clinic.edit_hours", c.id) && (
            <ActionForm action={closureAddAction} dict={dict} errorPrefix="clinic.error." submit={t("clinic.addClosure")} hidden={hidden}>
              <div className="grid gap-3 md:grid-cols-3">
                <Field label={t("app.date")}><input className={ui.input} type="date" name="date" required /></Field>
                <Field label={t("clinic.closureReasonAr")}><input className={ui.input} name="reasonAr" dir="rtl" /></Field>
                <Field label={t("clinic.closureReasonEn")}><input className={ui.input} name="reasonEn" dir="ltr" /></Field>
              </div>
            </ActionForm>
          )}
        </section>

        <section className={ui.card}>
          <h2 className="mb-4 font-medium">{t("clinic.details")}</h2>
          <fieldset disabled={!can(p, "clinic.edit", c.id)}>
            <ActionForm action={clinicDetailsAction} dict={dict} errorPrefix="clinic.error." submit={t("app.save")} hidden={hidden}>
              <LanguageFields locale={p.adminLocale} {...Object.fromEntries((["ar", "en"] as const).map((l) => [l, (
                  <div key={l} className="space-y-3" dir={l === "ar" ? "rtl" : "ltr"}>
                    <p className="text-sm font-medium">{t(`app.language.${l}` as AdminKey)}</p>
                    {FIELDS.map((f) => (
                      <Field key={f} label={t(`clinic.${f}` as AdminKey)}>
                        {f === "description"
                          ? <textarea className={ui.input} name={`${l}.${f}`} rows={3} defaultValue={c[l][f] ?? ""} />
                          : <input className={ui.input} name={`${l}.${f}`} defaultValue={c[l][f] ?? ""} />}
                      </Field>
                    ))}
                  </div>
                )])) as { ar: React.ReactNode; en: React.ReactNode }} />
            </ActionForm>
          </fieldset>
        </section>
      </div>
    </>
  );
}
