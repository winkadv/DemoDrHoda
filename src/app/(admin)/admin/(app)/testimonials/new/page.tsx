import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { loadTechniques } from "@/server/queries";
import { listMediaAdmin } from "@/server/admin/content";
import { testimonialSaveAction } from "@/server/actions/admin/content";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { TestimonialFields } from "@/components/admin/forms/TestimonialFields";
import { PageHeader, ui } from "@/components/admin/ui";

export default async function NewTestimonialPage() {
  const p = await authorize("testimonial.create");
  const t = adminT(p.adminLocale);
  const [techniques, media] = await Promise.all([loadTechniques(db(), p.adminLocale), listMediaAdmin(db())]);
  return (
    <>
      <PageHeader title={t("testimonial.new")} />
      <div className={ui.card}>
        <ActionForm action={testimonialSaveAction} dict={adminDict(p.adminLocale)} errorPrefix="content.error." submit={t("app.save")}>
          <TestimonialFields locale={p.adminLocale} t={t} value={null} techniques={techniques} media={media.filter((m) => !m.archivedAt).map((m) => ({ id: m.id, key: m.r2Key, alt: m.alt[p.adminLocale] }))} />
        </ActionForm>
      </div>
    </>
  );
}
