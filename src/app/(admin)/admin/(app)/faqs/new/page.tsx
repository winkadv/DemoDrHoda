import { adminDict, adminT } from "@/i18n/admin";
import { authorize } from "@/server/rbac/guard";
import { faqSaveAction } from "@/server/actions/admin/content";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { FaqFields } from "@/components/admin/forms/FaqFields";
import { PageHeader, ui } from "@/components/admin/ui";

export default async function NewFaqPage() {
  const p = await authorize("faq.create");
  const t = adminT(p.adminLocale);
  return (
    <>
      <PageHeader title={t("faq.new")} />
      <div className={ui.card}>
        <ActionForm action={faqSaveAction} dict={adminDict(p.adminLocale)} errorPrefix="content.error." submit={t("app.save")}>
          <FaqFields locale={p.adminLocale} t={t} value={null} />
        </ActionForm>
      </div>
    </>
  );
}
