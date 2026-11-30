import { notFound } from "next/navigation";
import { adminDate, adminDict, adminT, type AdminKey } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { piiKeys } from "@/server/request";
import { loadHealthConditions } from "@/server/queries";
import { BOOKING_STATUSES, bookingWhatsApp, getBooking } from "@/server/admin/bookings";
import { listClinicsAdmin } from "@/server/admin/clinics";
import * as c from "@/server/content/cached";
import { bookingArchiveAction, bookingNoteAction, bookingStatusAction } from "@/server/actions/admin/operations";
import { assignBookingAction } from "@/server/actions/admin/structure";
import { assignableStaff } from "@/server/admin/structure";
import { loadPrincipal } from "@/server/rbac/principal";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { Field, PageHeader, ui } from "@/components/admin/ui";

/** One booking request. Outside the user's clinics it does not exist for them (404). */
export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await authorize("booking.view");
  const b = await getBooking(db(), p, (await params).id, piiKeys());
  if (!b) notFound();
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const [clinics, techniques, conditions] = await Promise.all([listClinicsAdmin(db(), p, p.adminLocale), c.getTechniques(p.adminLocale), loadHealthConditions(db())]);
  const clinicName = clinics.find((x) => x.id === b.clinicId)?.name ?? "";
  const techniqueName = b.techniqueKey === "advise" ? t("booking.advise") : techniques.find((x) => x.key === b.techniqueKey)?.brandName ?? b.techniqueKey;
  // The WhatsApp message is in the language the patient used on the site.
  const [patientClinics, patientTechniques] = await Promise.all([c.getClinics(b.locale), c.getTechniques(b.locale)]);
  const patientTechnique = b.techniqueKey === "advise" ? adminT(b.locale)("booking.advise") : patientTechniques.find((x) => x.key === b.techniqueKey)?.brandName ?? b.techniqueKey;
  const wa = await bookingWhatsApp(db(), p, b, { clinic: patientClinics.find((x) => x.id === b.clinicId)?.shortName ?? clinicName, technique: patientTechnique });
  const hidden = { id: b.id };
  const row = (k: string, v: React.ReactNode) => <div className="flex flex-wrap justify-between gap-2 border-b border-brand/5 py-2 text-sm"><dt className="text-brand-ink/60">{k}</dt><dd>{v}</dd></div>;
  return (
    <>
      <PageHeader title={b.ref} description={t("ux.orderHelp")} actions={<span className={b.status === "new" ? ui.badgeWarn : ui.badge}>{t(`booking.status.${b.status}` as AdminKey)}</span>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <section className={ui.card}>
          <h2 className="mb-4 font-semibold">{t("ux.patientDetails")}</h2>
          <dl>
            {row(t("booking.patient"), b.pii ? b.name : t("booking.hidden"))}
            {row(t("booking.phone"), b.pii ? <span dir="ltr">{b.phone}</span> : t("booking.hidden"))}
            {row(t("booking.age"), b.pii ? b.age : t("booking.hidden"))}
            {row(t("booking.conditions"), b.pii ? (b.conditions ?? []).map((k) => conditions.find((x) => x.key === k)?.label[p.adminLocale] ?? k).join(", ") : t("booking.hidden"))}
            {row(t("app.clinic"), clinicName)}
            {row(t("booking.technique"), techniqueName)}
            {row(t("booking.requestedDate"), adminDate(p.adminLocale, `${b.requestedDate}T12:00:00Z`, false))}
            {row(t("booking.source"), t(`booking.source.${b.source}` as AdminKey))}
            {row(t("booking.locale"), t(`app.language.${b.locale}` as AdminKey))}
            {row(t("booking.received"), adminDate(p.adminLocale, b.createdAt))}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {wa && <a className={ui.btn} href={wa} target="_blank" rel="noopener noreferrer" data-staff-whatsapp>{t("booking.whatsapp")}</a>}
            {b.pii && b.phone && <a className={ui.btnGhost} href={`tel:${b.phone}`}>{t("booking.call")}</a>}
          </div>
        </section>
        <section className={`${ui.card} space-y-6`}>
          <h2 className="font-semibold">{t("ux.manageRequest")}</h2>
          {can(p, "booking.edit", b.clinicId) && (
            <ActionForm action={bookingStatusAction} dict={dict} errorPrefix="booking.error." submit={t("booking.changeStatus")} hidden={hidden}>
              <Field label={t("booking.newStatus")}>
                <select className={ui.input} name="status" defaultValue={b.status}>{BOOKING_STATUSES.map((s) => <option key={s} value={s}>{t(`booking.status.${s}` as AdminKey)}</option>)}</select>
              </Field>
              <Field label={t("booking.statusNote")}><textarea className={ui.input} name="note" rows={2} /></Field>
            </ActionForm>
          )}
          {can(p, "booking.edit", b.clinicId) && (
            <ActionForm action={assignBookingAction} dict={dict} errorPrefix="assign.error." submit={t("assign.save")} hidden={hidden} className="flex flex-wrap items-end gap-2">
              <Field label={t("assign.title")}>
                <select className={ui.input} name="assignee" defaultValue={b.assignedTo ?? ""}>
                  <option value="">{t("assign.nobody")}</option>
                  {(await assignableStaff(db(), "booking.view", b.clinicId, loadPrincipal)).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </Field>
            </ActionForm>
          )}
          <div>
            <h2 className="mb-2 font-medium">{t("booking.history")}</h2>
            <ol className="space-y-1 text-sm">
              {b.events.map((e) => (
                <li key={e.id}>{adminDate(p.adminLocale, e.at)}: {e.from ? `${t(`booking.status.${e.from}` as AdminKey)} > ` : ""}{t(`booking.status.${e.to}` as AdminKey)} {e.actor ? `(${e.actor})` : ""}{e.note ? `: ${e.note}` : ""}</li>
              ))}
            </ol>
          </div>
          <div>
            <h2 className="mb-2 font-medium">{t("booking.notes")}</h2>
            <ul className="mb-3 space-y-2 text-sm">{b.notes.map((n) => <li key={n.id} className="rounded-md bg-sand-soft p-2"><span className="block text-xs text-brand-ink/60">{adminDate(p.adminLocale, n.at)} · {n.author}</span>{n.body}</li>)}</ul>
            {can(p, "booking.add_note", b.clinicId) && (
              <ActionForm action={bookingNoteAction} dict={dict} errorPrefix="booking.error." submit={t("booking.addNote")} hidden={hidden}>
                <textarea className={ui.input} name="body" rows={3} required aria-label={t("booking.addNote")} />
              </ActionForm>
            )}
          </div>
          {can(p, "booking.delete", b.clinicId) && <details className="border-t border-brand/10 pt-4"><summary className="admin-editor-summary">{t("ux.archiveOptions")}</summary><div className="mt-3">          {can(p, "booking.delete", b.clinicId) && (b.archivedAt
            ? <ActionForm action={bookingArchiveAction} dict={dict} errorPrefix="booking.error." submit={t("app.restore")} hidden={{ ...hidden, archived: "0" }} />
            : <ActionForm action={bookingArchiveAction} dict={dict} errorPrefix="booking.error." submit={t("app.archive")} danger confirm={t("booking.archiveConfirm")} hidden={{ ...hidden, archived: "1" }} />)}</div></details>}
        </section>
      </div>
    </>
  );
}
