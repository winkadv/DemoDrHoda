import { notFound } from "next/navigation";
import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { listFaqsAdmin } from "@/server/admin/content";
import { faqArchiveAction, faqPublishAction, faqSaveAction } from "@/server/actions/admin/content";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { FaqFields } from "@/components/admin/forms/FaqFields";
import { ContentBadges } from "@/components/admin/Status";
import { PageHeader, ui } from "@/components/admin/ui";

export default async function FaqPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await authorize("faq.view");
  const id = (await params).id;
  const f = (await listFaqsAdmin(db())).find((x) => x.id === id);
  if (!f) notFound();
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const published = f.ar?.status === "published";
  return (
    <>
      <PageHeader title={(f[p.adminLocale] ?? f.ar)?.question ?? ""} actions={<ContentBadges t={t} published={published} archived={!!f.archivedAt} />} />
      <div className="space-y-6">
        <section className={ui.card}>
          <fieldset disabled={!can(p, "faq.edit")}>
            <ActionForm action={faqSaveAction} dict={dict} errorPrefix="content.error." submit={t("app.save")} hidden={{ id: f.id }}>
              <FaqFields locale={p.adminLocale} t={t} value={f} />
            </ActionForm>
          </fieldset>
        </section>
        <section className={`${ui.card} flex flex-wrap gap-4`}>
          {can(p, "faq.publish") && !f.archivedAt && <ActionForm action={faqPublishAction} dict={dict} errorPrefix="content.error." submit={published ? t("app.unpublish") : t("app.publish")} hidden={{ id: f.id, publish: published ? "0" : "1" }} />}
          {can(p, "faq.delete") && (f.archivedAt
            ? <ActionForm action={faqArchiveAction} dict={dict} errorPrefix="content.error." submit={t("app.restore")} hidden={{ id: f.id, archived: "0" }} />
            : <ActionForm action={faqArchiveAction} dict={dict} errorPrefix="content.error." submit={t("app.archive")} danger confirm={t("app.archive")} hidden={{ id: f.id, archived: "1" }} />)}
        </section>
      </div>
    </>
  );
}
