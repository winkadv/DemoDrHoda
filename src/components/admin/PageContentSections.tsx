import { adminT } from "@/i18n/admin";
import { db } from "@/server/db/client";
import type { Principal } from "@/server/rbac/principal";
import { can } from "@/server/rbac/principal";
import { leaves, listHomeSections } from "@/server/admin/sections";
import { listMediaAdmin } from "@/server/admin/content";
import { mediaSrc } from "@/lib/media-url";
import { sectionEditorFields, sectionEditorValues } from "./section-editor-model";
import { SectionsEditor } from "./SectionsEditor";
import { sectionContentLink } from "@/server/admin/section-links";

/** Reuse the real section editor, and its existing authorized save action, within page management. */
export async function PageContentSections({ principal: p, pageKey }: { principal: Principal; pageKey: string }) {
  const t = adminT(p.adminLocale);
  const [all, media] = await Promise.all([listHomeSections(db()), listMediaAdmin(db())]);
  const sections = pageKey === "about" ? all.filter((section) => ["about", "creds", "philosophy"].includes(section.type)).sort((a, b) => ["about", "philosophy", "creds"].indexOf(a.type) - ["about", "philosophy", "creds"].indexOf(b.type)) : all;
  return <div className="admin-page-content">
    <p className="admin-note">{pageKey === "about" ? t("design.sharedAbout") : t("design.savedImmediately")}</p>
    <SectionsEditor locale={p.adminLocale} initialSection={pageKey === "about" ? "about" : undefined} previewInitiallyOpen={false} editable={can(p, "page.edit")} mediaHref={can(p, "media.view") ? "/admin/media" : undefined}
      sections={sections.map((section) => { const fields = sectionEditorFields(leaves(section.content)); return { id: section.id, type: section.type, fields, values: sectionEditorValues(fields), related: sectionContentLink(p, section.type) }; })}
      images={media.filter((image) => !image.archivedAt).map((image) => ({ id: image.id, src: mediaSrc(image.r2Key, { width: 480 }), alt: image.alt, name: image.r2Key.split("/").at(-1) ?? image.r2Key }))} />
  </div>;
}
