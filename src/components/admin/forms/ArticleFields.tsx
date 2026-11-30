import type { AdminTranslator } from "@/i18n/admin";
import { Field, ui } from "../ui";
import { LanguageFields } from "../LanguageFields";

type Side = { title: string; slug: string; excerpt: string | null; body: unknown; metaTitle: string | null; metaDescription: string | null } | null;
type Value = { categoryId: string; featured: boolean; isSample: boolean; coverMediaId: string | null; ar: Side; en: Side } | null;

const paragraphs = (body: unknown) => ((body as { paragraphs?: string[] } | null)?.paragraphs ?? []).join("\n\n");

/** Article fields: Arabic and English side by side, paragraphs separated by an empty line. */
export function ArticleFields({ t, value, categories, media, locale }: { t: AdminTranslator; value: Value; categories: { id: string; name: { ar: string; en: string } }[]; media: { id: string; key: string; alt: string }[]; locale: "ar" | "en" }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-3">
        <Field label={t("article.category")}>
          <select className={ui.input} name="categoryId" defaultValue={value?.categoryId ?? categories[0]?.id} required>{categories.map((c) => <option key={c.id} value={c.id}>{c.name[locale]}</option>)}</select>
        </Field>
        <Field label={t("nav.media")}>
          <select className={ui.input} name="coverMediaId" defaultValue={value?.coverMediaId ?? ""}>
            <option value="">{t("app.none")}</option>
            {media.map((m) => <option key={m.id} value={m.id}>{m.alt || m.key}</option>)}
          </select>
        </Field>
        <div className="space-y-2 pt-6 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={value?.featured ?? false} />{t("article.featured")}</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="isSample" defaultChecked={value?.isSample ?? false} />{t("content.sampleFlag")}</label>
        </div>
      </div>
      <p className={ui.hint}>{t("content.sampleHint")}</p>
      <LanguageFields locale={locale} {...Object.fromEntries((["ar", "en"] as const).map((l) => {
          const v = value?.[l] ?? null;
          return [l, (
            <div key={l} className="space-y-3" dir={l === "ar" ? "rtl" : "ltr"}>
              <p className="text-sm font-medium">{l === "ar" ? t("content.arabic") : t("content.english")}</p>
              <Field label={t("article.heading")}><input className={ui.input} name={`${l}.title`} required defaultValue={v?.title} /></Field>
              <Field label={t("content.slug")} hint={t("content.slugHint")}><input className={ui.input} name={`${l}.slug`} required dir="ltr" defaultValue={v?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" /></Field>
              <Field label={t("article.excerpt")}><textarea className={ui.input} name={`${l}.excerpt`} rows={2} defaultValue={v?.excerpt ?? ""} /></Field>
              <Field label={t("content.body")} hint={t("content.bodyHint")}><textarea className={ui.input} name={`${l}.body`} rows={12} defaultValue={paragraphs(v?.body)} /></Field>
              <details className="admin-advanced"><summary>{t("design.searchSettings")}</summary>
              <Field label={t("content.metaTitle")}><input className={ui.input} name={`${l}.metaTitle`} defaultValue={v?.metaTitle ?? ""} /></Field>
              <Field label={t("content.metaDescription")}><textarea className={ui.input} name={`${l}.metaDescription`} rows={2} defaultValue={v?.metaDescription ?? ""} /></Field>
              </details>
            </div>
          )];
        })) as { ar: React.ReactNode; en: React.ReactNode }} />
      <p className={ui.hint}>{t("article.slugRedirect")} {t("content.revisionsKept")}</p>
    </div>
  );
}
