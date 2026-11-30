import { notFound } from "next/navigation";
import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { articleCategories, getArticleAdmin, listMediaAdmin } from "@/server/admin/content";
import { articleArchiveAction, articlePublishAction, articleSaveAction } from "@/server/actions/admin/content";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { ArticleFields } from "@/components/admin/forms/ArticleFields";
import { ContentBadges } from "@/components/admin/Status";
import { PageHeader, ui } from "@/components/admin/ui";

export default async function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const p = await authorize("article.view");
  const a = await getArticleAdmin(db(), (await params).id);
  if (!a) notFound();
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const [cats, media] = await Promise.all([articleCategories(db()), listMediaAdmin(db())]);
  const published = a.ar?.status === "published" || a.en?.status === "published";
  const editable = can(p, "article.edit") || can(p, "article.edit_own");
  return (
    <>
      <PageHeader title={(a[p.adminLocale] ?? a.ar ?? a.en)?.title ?? ""} actions={<ContentBadges t={t} published={published} sample={a.isSample} archived={!!a.archivedAt} />} />
      <div className="space-y-6">
        <section className={ui.card}>
          <fieldset disabled={!editable}>
            <ActionForm action={articleSaveAction} dict={dict} errorPrefix="content.error." submit={t("app.save")} hidden={{ id: a.id }}>
              <ArticleFields t={t} value={a} categories={cats} media={media.filter((m) => !m.archivedAt).map((m) => ({ id: m.id, key: m.r2Key, alt: m.alt[p.adminLocale] }))} locale={p.adminLocale} />
            </ActionForm>
          </fieldset>
        </section>
        <section className={`${ui.card} flex flex-wrap gap-4`}>
          {can(p, "article.publish") && !a.archivedAt && <ActionForm action={articlePublishAction} dict={dict} errorPrefix="content.error." submit={published ? t("app.unpublish") : t("app.publish")} hidden={{ id: a.id, publish: published ? "0" : "1" }} />}
          {can(p, "article.delete") && (a.archivedAt
            ? <ActionForm action={articleArchiveAction} dict={dict} errorPrefix="content.error." submit={t("app.restore")} hidden={{ id: a.id, archived: "0" }} />
            : <ActionForm action={articleArchiveAction} dict={dict} errorPrefix="content.error." submit={t("app.archive")} danger confirm={t("app.archive")} hidden={{ id: a.id, archived: "1" }} />)}
        </section>
      </div>
    </>
  );
}
