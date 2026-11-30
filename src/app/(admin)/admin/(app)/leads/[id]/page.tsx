import { notFound } from "next/navigation";
import { adminDate, adminDict, adminT, type AdminKey } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { piiKeys } from "@/server/request";
import { getLead, LEAD_STATUSES, leadWhatsApp } from "@/server/admin/leads";
import { leadArchiveAction, leadNoteAction, leadStatusAction } from "@/server/actions/admin/operations";
import { assignLeadAction } from "@/server/actions/admin/structure";
import { assignableStaff } from "@/server/admin/structure";
import { loadPrincipal } from "@/server/rbac/principal";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { Field, PageHeader, ui } from "@/components/admin/ui";

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await authorize("lead.view");
  const lead = await getLead(db(), p, (await params).id, piiKeys());
  if (!lead) notFound();
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const wa = await leadWhatsApp(db(), p, lead);
  const hidden = { id: lead.id };
  return (
    <>
      <PageHeader title={lead.phone ?? t("booking.hidden")} actions={<span className={lead.status === "new" ? ui.badgeWarn : ui.badge}>{t(`lead.status.${lead.status}` as AdminKey)}</span>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className={`${ui.card} space-y-2 text-sm`}>
          <p>{t("booking.locale")}: {t(`app.language.${lead.locale}` as AdminKey)}</p>
          <p>{t("lead.page")}: <span dir="ltr">{lead.pagePath ?? ""}</span></p>
          <p>{t("booking.received")}: {adminDate(p.adminLocale, lead.createdAt)}</p>
          <div className="flex flex-wrap gap-2 pt-2">
            {wa && <a className={ui.btn} href={wa} target="_blank" rel="noopener noreferrer" data-staff-whatsapp>{t("booking.whatsapp")}</a>}
            {lead.phone && <a className={ui.btnGhost} href={`tel:${lead.phone}`}>{t("booking.call")}</a>}
          </div>
        </section>
        <section className={`${ui.card} space-y-6`}>
          <h2 className="font-semibold">{t("ux.manageRequest")}</h2>
          {can(p, "lead.edit") && (
            <ActionForm action={leadStatusAction} dict={dict} errorPrefix="booking.error." submit={t("booking.changeStatus")} hidden={hidden}>
              <Field label={t("booking.newStatus")}>
                <select className={ui.input} name="status" defaultValue={lead.status}>{LEAD_STATUSES.map((s) => <option key={s} value={s}>{t(`lead.status.${s}` as AdminKey)}</option>)}</select>
              </Field>
              <Field label={t("booking.statusNote")}><textarea className={ui.input} name="note" rows={2} /></Field>
            </ActionForm>
          )}
          {can(p, "lead.edit") && (
            <ActionForm action={assignLeadAction} dict={dict} errorPrefix="assign.error." submit={t("assign.save")} hidden={hidden} className="flex flex-wrap items-end gap-2">
              <Field label={t("assign.title")}>
                <select className={ui.input} name="assignee" defaultValue={lead.assignedTo ?? ""}>
                  <option value="">{t("assign.nobody")}</option>
                  {(await assignableStaff(db(), "lead.view", null, loadPrincipal)).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </Field>
            </ActionForm>
          )}
          <div>
            <h2 className="mb-2 font-medium">{t("booking.history")}</h2>
            <ol className="space-y-1 text-sm">
              {lead.events.map((e) => <li key={e.id}>{adminDate(p.adminLocale, e.at)}: {e.from ? `${t(`lead.status.${e.from}` as AdminKey)} > ` : ""}{t(`lead.status.${e.to}` as AdminKey)} {e.actor ? `(${e.actor})` : ""}{e.note ? `: ${e.note}` : ""}</li>)}
            </ol>
          </div>
          <div>
            <h2 className="mb-2 font-medium">{t("booking.notes")}</h2>
            <ul className="mb-3 space-y-2 text-sm">{lead.notes.map((n) => <li key={n.id} className="rounded-md bg-sand-soft p-2"><span className="block text-xs text-brand-ink/60">{adminDate(p.adminLocale, n.at)} · {n.author}</span>{n.body}</li>)}</ul>
            {can(p, "lead.add_note") && (
              <ActionForm action={leadNoteAction} dict={dict} errorPrefix="booking.error." submit={t("booking.addNote")} hidden={hidden}>
                <textarea className={ui.input} name="body" rows={3} required aria-label={t("booking.addNote")} />
              </ActionForm>
            )}
          </div>
          {can(p, "lead.delete") && <details className="border-t border-brand/10 pt-4"><summary className="admin-editor-summary">{t("ux.archiveOptions")}</summary><div className="mt-3">          {can(p, "lead.delete") && (lead.archivedAt
            ? <ActionForm action={leadArchiveAction} dict={dict} errorPrefix="booking.error." submit={t("app.restore")} hidden={{ ...hidden, archived: "0" }} />
            : <ActionForm action={leadArchiveAction} dict={dict} errorPrefix="booking.error." submit={t("app.archive")} danger confirm={t("lead.archiveConfirm")} hidden={{ ...hidden, archived: "1" }} />)}</div></details>}
        </section>
      </div>
    </>
  );
}
