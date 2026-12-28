import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { mediaSrc } from "@/lib/media-url";
import { listResultsAdmin } from "@/server/admin/content";
import { resultAddAction, resultSetAction } from "@/server/actions/admin/content";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { ContentBadges } from "@/components/admin/Status";
import { Field, PageHeader, ui } from "@/components/admin/ui";

/** Before/after images: upload the finished image, choose the order, hide or archive it. */
export default async function ResultsAdminPage() {
  const p = await authorize("result.view");
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const rows = await listResultsAdmin(db());
  const set = (id: string, to: string, label: string, danger = false) => (
    <ActionForm action={resultSetAction} dict={dict} errorPrefix="content.error." submit={label} danger={danger} confirm={danger ? label : undefined} hidden={{ id, to }} />
  );
  return (
    <>
      <PageHeader title={t("nav.result")} description={t("result.intro")} />
      {can(p, "result.create") && can(p, "result.publish") && can(p, "media.create") && (
        <section className={`${ui.card} mb-6`}>
          <ActionForm action={resultAddAction} dict={dict} errorPrefix="content.error." submit={t("result.add")}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={t("result.files")} hint={t("result.filesHint")}><input className={ui.input} type="file" name="files" accept="image/jpeg,image/png,image/webp" multiple required /></Field>
              <Field label={t("result.consentDate")} hint={t("result.consentHint")}><input className={ui.input} type="date" name="consentDate" required /></Field>
            </div>
          </ActionForm>
        </section>
      )}
      {!rows.length && <p className={ui.hint}>{t("result.empty")}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map(({ r, key, signedOn }, i) => (
          <article key={r.id} className={`${ui.card} space-y-3`} data-result-row>
            <img src={mediaSrc(key, { width: 512 })} alt={t("result.alt")} className="aspect-[4/5] w-full rounded-md bg-sand-soft object-contain" loading="lazy" />
            <ContentBadges t={t} published={r.status === "published"} sample={r.isSample} archived={!!r.archivedAt} />
            {signedOn && <p className={ui.hint}>{t("testimonial.photoConsentOnFile")}: <span dir="ltr">{signedOn}</span></p>}
            <div className="flex flex-wrap gap-2">
              {!r.archivedAt && i > 0 && can(p, "result.edit") && set(r.id, "first", t("result.first"))}
              {!r.archivedAt && can(p, "result.publish") && (r.status === "published" ? set(r.id, "unpublish", t("app.unpublish")) : set(r.id, "publish", t("app.publish")))}
              {can(p, "result.delete") && (r.archivedAt ? set(r.id, "restore", t("app.restore")) : set(r.id, "archive", t("app.archive"), true))}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
