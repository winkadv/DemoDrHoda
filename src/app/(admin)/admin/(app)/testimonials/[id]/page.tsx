import { notFound } from "next/navigation";
import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { loadTechniques } from "@/server/queries";
import { listMediaAdmin, listTestimonialsAdmin } from "@/server/admin/content";
import { testimonialArchiveAction, testimonialPublishAction, testimonialSaveAction } from "@/server/actions/admin/content";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { TestimonialFields } from "@/components/admin/forms/TestimonialFields";
import { ContentBadges } from "@/components/admin/Status";
import { Field, PageHeader, ui } from "@/components/admin/ui";

export default async function TestimonialPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await authorize("testimonial.view");
  const id = (await params).id;
  const row = (await listTestimonialsAdmin(db())).find((x) => x.t.id === id)?.t;
  if (!row) notFound();
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const [techniques, media] = await Promise.all([loadTechniques(db(), p.adminLocale), listMediaAdmin(db())]);
  const published = row.status === "published";
  return (
    <>
      <PageHeader title={row.displayName[p.adminLocale]} actions={<ContentBadges t={t} published={published} sample={row.isSample} archived={!!row.archivedAt} />} />
      <div className="space-y-6">
        <section className={ui.card}>
          <fieldset disabled={!can(p, "testimonial.edit")}>
            <ActionForm action={testimonialSaveAction} dict={dict} errorPrefix="content.error." submit={t("app.save")} hidden={{ id: row.id }}>
              <TestimonialFields locale={p.adminLocale} t={t} value={row} techniques={techniques} media={media.filter((m) => !m.archivedAt).map((m) => ({ id: m.id, key: m.r2Key, alt: m.alt[p.adminLocale] }))} />
              <p className={ui.hint}>{t("content.revisionsKept")}</p>
            </ActionForm>
          </fieldset>
        </section>
        <section className={`${ui.card} flex flex-wrap items-end gap-6`}>
          {can(p, "testimonial.publish") && !row.archivedAt && (published
            ? <ActionForm action={testimonialPublishAction} dict={dict} errorPrefix="content.error." submit={t("app.unpublish")} hidden={{ id: row.id, publish: "0" }} />
            : (
              <ActionForm action={testimonialPublishAction} dict={dict} errorPrefix="content.error." submit={t("app.publish")} hidden={{ id: row.id, publish: "1" }}>
                {!row.isSample && (row.consentRecordId
                  ? <p className={ui.badge}>{t("testimonial.consentOnFile")}</p>
                  : <Field label={t("testimonial.consentDate")} hint={t("testimonial.consentHint")}><input className={ui.input} type="date" name="consentDate" /></Field>)}
              </ActionForm>
            ))}
          {can(p, "testimonial.delete") && (row.archivedAt
            ? <ActionForm action={testimonialArchiveAction} dict={dict} errorPrefix="content.error." submit={t("app.restore")} hidden={{ id: row.id, archived: "0" }} />
            : <ActionForm action={testimonialArchiveAction} dict={dict} errorPrefix="content.error." submit={t("app.archive")} danger confirm={t("app.archive")} hidden={{ id: row.id, archived: "1" }} />)}
        </section>
      </div>
    </>
  );
}
