import { adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { sectionContentLink } from "@/server/admin/section-links";
import { leaves, listHomeSections } from "@/server/admin/sections";
import { listMediaAdmin } from "@/server/admin/content";
import { mediaSrc } from "@/lib/media-url";
import { SectionsEditor } from "@/components/admin/SectionsEditor";
import { sectionEditorFields, sectionEditorValues } from "@/components/admin/section-editor-model";
import { PageHeader } from "@/components/admin/ui";

export default async function SectionsPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const p = await authorize("page.view");
  const t = adminT(p.adminLocale);
  const [sections, media, query] = await Promise.all([listHomeSections(db()), listMediaAdmin(db()), searchParams]);
  return <>
    <PageHeader title={t("sections.title")} description={t("editor.intro")} />
    <SectionsEditor locale={p.adminLocale} previewInitiallyOpen={false} editable={can(p, "page.edit")} initialSection={query.section} mediaHref={can(p, "media.view") ? "/admin/media" : undefined}
      sections={sections.map((section) => {
        const fields = sectionEditorFields(leaves(section.content));
        return { id: section.id, type: section.type, fields, values: sectionEditorValues(fields), related: sectionContentLink(p, section.type) };
      })}
      images={media.filter((image) => !image.archivedAt).map((image) => ({ id: image.id, src: mediaSrc(image.r2Key, { width: 480 }), alt: image.alt, name: image.r2Key.split("/").at(-1) ?? image.r2Key }))} />
  </>;
}
