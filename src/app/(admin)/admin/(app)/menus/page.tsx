import { adminDict, adminT, type AdminKey } from "@/i18n/admin";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { can } from "@/server/rbac/principal";
import { listNavAdmin } from "@/server/admin/structure";
import { navAction } from "@/server/actions/admin/structure";
import { ActionForm } from "@/components/admin/forms/ActionForm";
import { PageHeader, ui } from "@/components/admin/ui";

/** Menu labels, order and visibility; where an item points stays as designed. */
export default async function MenusPage() {
  const p = await authorize("nav.view");
  const t = adminT(p.adminLocale);
  const dict = adminDict(p.adminLocale);
  const items = await listNavAdmin(db());
  const locations = [...new Set(items.map((i) => i.location))];
  return (
    <>
      <PageHeader title={t("menus.title")} />
      <div className="space-y-6">
        {locations.map((loc) => (
          <section key={loc} className={ui.card}>
            <h2 className="mb-3 font-medium">{t(`menus.location.${loc}` as AdminKey)}</h2>
            <div className="hidden gap-2 pb-2 text-xs text-brand-ink/50 md:grid md:grid-cols-[1fr_1fr_80px_auto_auto]"><span>{t("content.arabic")}</span><span>{t("content.english")}</span><span>{t("content.sort")}</span><span>{t("menus.hidden")}</span><span>{t("app.actions")}</span></div>
            <div className="space-y-3">
              {items.filter((i) => i.location === loc).map((i) => (
                <fieldset key={i.id} disabled={!can(p, "nav.edit")}>
                  <ActionForm action={navAction} dict={dict} errorPrefix="content.error." submit={t("app.save")} hidden={{ id: i.id }} className="grid items-center gap-2 md:grid-cols-[1fr_1fr_80px_auto_auto]">
                    <input className={ui.input} name="labelAr" defaultValue={i.label.ar} dir="rtl" aria-label={t("menus.labelAr")} />
                    <input className={ui.input} name="labelEn" defaultValue={i.label.en} dir="ltr" aria-label={t("menus.labelEn")} />
                    <input className={ui.input} name="sort" type="number" defaultValue={i.sort} aria-label={t("content.sort")} />
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="hidden" defaultChecked={!!i.archivedAt} />{t("menus.hidden")}</label>
                  </ActionForm>
                </fieldset>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
