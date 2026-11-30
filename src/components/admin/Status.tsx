import type { AdminTranslator } from "@/i18n/admin";
import { ui } from "./ui";

/** Published / draft / sample / archived badges shared by the content pages. */
export function ContentBadges({ t, published, sample, archived }: { t: AdminTranslator; published: boolean; sample?: boolean; archived?: boolean }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className={published ? ui.badge : ui.badgeMuted}>{published ? t("app.published") : t("app.draft")}</span>
      {sample && <span className={ui.badgeWarn}>{t("app.sample")}</span>}
      {archived && <span className={ui.badgeMuted}>{t("app.archived")}</span>}
    </span>
  );
}
