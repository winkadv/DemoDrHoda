import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { mediaSrc } from "@/lib/media-url";
import { listMediaAdmin } from "@/server/admin/content";
import { createStorage, storageFromEnv } from "@/server/media/storage";
import { mediaAltAction, mediaArchiveAction, mediaUploadAction } from "@/server/actions/admin/content";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { DataTable } from "@/components/admin/DataTable";
import { Field, PageHeader, ui } from "@/components/admin/ui";

export default async function MediaPage() {
  const p = await authorize("media.view");
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const items = await listMediaAdmin(db());
  const privateItems = can(p, "media.view_private") ? await listMediaAdmin(db(), { private: true }) : [];
  // A private row whose file is gone from storage gets a placeholder instead of a broken image.
  // Checked here, behind media.view_private, so nothing about the file reaches anyone else.
  const storage = privateItems.length ? createStorage(storageFromEnv()) : null;
  const missing = new Set((await Promise.all(privateItems.map(async (m) => ((await storage!.exists("media-private", m.r2Key).catch(() => false)) ? null : m.id)))).filter(Boolean));
  return (
    <>
      <PageHeader title={t("media.title")} description={t("ux.mediaIntro")} />
      {can(p, "media.create") && (
        <details className={`${ui.card} admin-disclosure mb-6`}><summary className="admin-editor-summary">+ {t("media.upload")}</summary>
          <ActionForm action={mediaUploadAction} dict={dict} errorPrefix="content.error." submit={t("media.upload")}>
            <div className="grid gap-4 md:grid-cols-3">
              <Field label={t("media.file")} hint={t("media.uploadHint")}><input className={ui.input} type="file" name="file" accept="image/jpeg,image/png,image/webp" required /></Field>
              <Field label={t("media.altAr")}><input className={ui.input} name="altAr" dir="rtl" /></Field>
              <Field label={t("media.altEn")}><input className={ui.input} name="altEn" dir="ltr" /></Field>
            </div>
            {can(p, "media.view_private") && (
              <div className="flex flex-wrap items-end gap-4">
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="patientPhoto" />{t("media.patientPhoto")}</label>
                <Field label={t("media.consentDate")}><input className={ui.input} type="date" name="consentDate" /></Field>
                <p className={ui.hint}>{t("media.privateHint")}</p>
              </div>
            )}
          </ActionForm>
        </details>
      )}
      {privateItems.length > 0 && (
        <section className={`${ui.card} mb-6`}>
          <h2 className="mb-3 font-medium">{t("media.private")}</h2>
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {privateItems.map((m) => (
              <figure key={m.id} className="space-y-1" data-private-media>
                {missing.has(m.id)
                  ? <div role="img" aria-label={t("media.fileMissing")} className="flex aspect-square w-full items-center justify-center rounded-md border border-dashed border-brand/25 bg-sand-soft p-3 text-center text-xs text-brand-ink/60" data-media-missing>{t("media.fileMissing")}</div>
                  : <img src={`/admin/media/private/${m.id}`} alt={m.alt[p.adminLocale]} className="aspect-square w-full rounded-md bg-sand-soft object-cover" loading="lazy" />}
                <figcaption className="text-xs text-brand-ink/60">{m.alt[p.adminLocale]}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      <DataTable locale={p.adminLocale} columns={[t("sections.image"), t("media.altAr"), t("media.altEn"), t("app.actions")]} rows={items.map((m) => ({
        id: m.id, search: `${m.alt.ar} ${m.alt.en} ${m.r2Key}`, archived: !!m.archivedAt, cells: [
          <div key="preview" className="flex items-center gap-3"><img src={mediaSrc(m.r2Key)} alt={m.alt[p.adminLocale]} className="h-16 w-20 rounded-md bg-sand-soft object-contain" loading="lazy" /><span className="text-xs text-brand-ink/60">{t("media.dimensions", { w: m.width, h: m.height, kb: Math.round(m.bytes / 1024) })}{m.archivedAt && <span className={ui.badgeMuted}>{t("app.archived")}</span>}</span></div>,
          <p key="ar" dir="rtl">{m.alt.ar}</p>, <p key="en" dir="ltr">{m.alt.en}</p>,
          <details key="edit" className="admin-disclosure"><summary className="admin-editor-summary">{t("ux.editMetadata")}</summary><div className="min-w-64 space-y-4"><fieldset disabled={!can(p, "media.edit")}>
            <ActionForm action={mediaAltAction} dict={dict} errorPrefix="content.error." submit={t("app.save")} hidden={{ id: m.id }}>
              <Field label={t("media.altAr")}><input className={ui.input} name="altAr" defaultValue={m.alt.ar} dir="rtl" /></Field>
              <Field label={t("media.altEn")}><input className={ui.input} name="altEn" defaultValue={m.alt.en} dir="ltr" /></Field>
            </ActionForm>
          </fieldset>
          {can(p, "media.delete") && <ActionForm action={mediaArchiveAction} dict={dict} errorPrefix="content.error." submit={m.archivedAt ? t("app.restore") : t("app.archive")} danger={!m.archivedAt} confirm={!m.archivedAt ? t("app.archive") : undefined} hidden={{ id: m.id, archived: m.archivedAt ? "0" : "1" }} />}
          </div></details>,
        ],
      }))} />
    </>
  );
}
