import { notFound } from "next/navigation";
import { adminDict, adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import type { Permission } from "@/server/rbac/permissions";
import { listPagesAdmin } from "@/server/admin/content";
import { pageTextsAction } from "@/server/actions/admin/content";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { Field, PageHeader, ui } from "@/components/admin/ui";
import Link from "next/link";
import { LanguageFields } from "@/components/admin/LanguageFields";
import { PageWorkspace } from "@/components/admin/PageWorkspace";
import { PageContentSections } from "@/components/admin/PageContentSections";

/** Page titles, search texts and (legal pages) body text. Homepage section texts are edited in 6d. */
export default async function PageTextsPage({ params }: { params: Promise<{ key: string }> }) {
  const p = await authorize("page.view");
  const key = (await params).key;
  const page = (await listPagesAdmin(db())).find((x) => x.key === key);
  if (!page || !page.ar || !page.en) notFound();
  const t = adminT(p.adminLocale);
  const related: Record<string, { permission: Permission; href: string; label: string }> = {
    clinics: { permission: "clinic.view", href: "/admin/clinics", label: t("nav.clinic") },
    techniques: { permission: "technique.view", href: "/admin/techniques", label: t("nav.technique") },
    process: { permission: "process.view", href: "/admin/process", label: t("nav.process") },
    results: { permission: "testimonial.view", href: "/admin/testimonials", label: t("nav.testimonial") },
    journal: { permission: "article.view", href: "/admin/articles", label: t("nav.article") },
    faq: { permission: "faq.view", href: "/admin/faqs", label: t("nav.faq") },
  };
  const contentLink = related[key];
  const paragraphs = (body: unknown) => ((body as { paragraphs?: string[] } | null)?.paragraphs ?? []).join("\n\n");
  return (
    <>
      <PageHeader title={page[p.adminLocale]!.title} description={t("design.editorIntro")} actions={<Link href={`/${p.adminLocale}${key === "home" ? "" : `/${key}`}`} target="_blank" className={ui.btnGhost}>{t("design.visitPage")}</Link>} />
      {contentLink && can(p, contentLink.permission) && <div className="admin-content-links"><Link href={contentLink.href} className={ui.btnGhost}>{t("design.pageContent")}: {contentLink.label}</Link></div>}
      <PageWorkspace locale={p.adminLocale} content={["home", "about"].includes(key) ? <PageContentSections principal={p} pageKey={key} /> : undefined} settings={<div className="admin-editor-layout"><div className={ui.card}>
        <fieldset disabled={!can(p, "page.edit")}>
          <ActionForm action={pageTextsAction} dict={adminDict(p.adminLocale)} errorPrefix="content.error." submit={t("app.save")} hidden={{ key }}>
            <LanguageFields locale={p.adminLocale} {...Object.fromEntries((["ar", "en"] as const).map((l) => {
                const v = page[l]!;
                return [l, (
                  <div key={l} className="space-y-3" dir={l === "ar" ? "rtl" : "ltr"}>
                    <p className="text-sm font-medium">{l === "ar" ? t("content.arabic") : t("content.english")}</p>
                    <Field label={t("pages.pageTitle")}><input className={ui.input} name={`${l}.title`} required defaultValue={v.title} /></Field>
                    <details className="admin-advanced"><summary>{t("design.searchSettings")}</summary><div className="space-y-4">
                    <Field label={t("content.metaTitle")}><input className={ui.input} name={`${l}.metaTitle`} defaultValue={v.metaTitle ?? ""} /></Field>
                    <Field label={t("content.metaDescription")}><textarea className={ui.input} name={`${l}.metaDescription`} rows={3} defaultValue={v.metaDescription ?? ""} /></Field>
                    </div></details>
                    {["privacy", "medical-disclaimer"].includes(key) ? <Field label={t("content.body")}><textarea className={ui.input} name={`${l}.body`} rows={10} defaultValue={paragraphs(v.body)} /></Field> : <input type="hidden" name={`${l}.body`} value={paragraphs(v.body)} />}
                  </div>
                )];
              })) as { ar: React.ReactNode; en: React.ReactNode }} />
            {can(p, "page.publish") && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="noindex" defaultChecked={page.ar.noindex} />{t("pages.noindex")}</label>}
          </ActionForm>
        </fieldset>
      </div><aside className="admin-editor-note"><h2>{t("design.pageSettings")}</h2><p>{t("design.savedImmediately")}</p><p className="mt-3">{t("design.editorIntro")}</p><Link href="/admin/pages">{t("pages.title")}</Link></aside></div>} />
    </>
  );
}
