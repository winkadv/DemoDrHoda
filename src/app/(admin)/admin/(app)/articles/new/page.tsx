import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { articleCategories, listMediaAdmin } from "@/server/admin/content";
import { articleSaveAction } from "@/server/actions/admin/content";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { ArticleFields } from "@/components/admin/forms/ArticleFields";
import { PageHeader, ui } from "@/components/admin/ui";

export default async function NewArticlePage() {
  const p = await authorize("article.create");
  const t = adminT(p.adminLocale);
  const [cats, media] = await Promise.all([articleCategories(db()), listMediaAdmin(db())]);
  return (
    <>
      <PageHeader title={t("article.new")} />
      <div className={ui.card}>
        <ActionForm action={articleSaveAction} dict={adminDict(p.adminLocale)} errorPrefix="content.error." submit={t("app.save")}>
          <ArticleFields t={t} value={null} categories={cats} media={media.filter((m) => !m.archivedAt).map((m) => ({ id: m.id, key: m.r2Key, alt: m.alt[p.adminLocale] }))} locale={p.adminLocale} />
        </ActionForm>
      </div>
    </>
  );
}
