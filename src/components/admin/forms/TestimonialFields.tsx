import type { AdminTranslator } from "@/i18n/admin";
import { Field, ui } from "../ui";
import { LanguageFields } from "../LanguageFields";

type Value = { quote: { ar: string; en: string }; displayName: { ar: string; en: string }; techniqueId: string | null; showOnHome: boolean; sort: number; isSample: boolean };

/** Review fields, Arabic and English side by side (plan 9.1). */
export function TestimonialFields({ t, locale = "ar", value, techniques }: { t: AdminTranslator; locale?: "ar" | "en"; value: Value | null; techniques: { id: string; brandName: string }[] }) {
  return (
    <div className="space-y-4">
      <LanguageFields locale={locale} ar={<div className="space-y-3" dir="rtl">
          <p className="text-sm font-medium">{t("content.arabic")}</p>
          <Field label={t("testimonial.quote")}><textarea className={ui.input} name="quoteAr" rows={4} required defaultValue={value?.quote.ar} /></Field>
          <Field label={t("testimonial.name")}><input className={ui.input} name="nameAr" required defaultValue={value?.displayName.ar} /></Field>
        </div>} en={<div className="space-y-3" dir="ltr">
          <p className="text-sm font-medium">{t("content.english")}</p>
          <Field label={t("testimonial.quote")}><textarea className={ui.input} name="quoteEn" rows={4} required defaultValue={value?.quote.en} /></Field>
          <Field label={t("testimonial.name")}><input className={ui.input} name="nameEn" required defaultValue={value?.displayName.en} /></Field>
        </div>} />
      <div className="grid gap-4 md:grid-cols-3">
        <Field label={t("testimonial.technique")}>
          <select className={ui.input} name="techniqueId" defaultValue={value?.techniqueId ?? ""}>
            <option value="">{t("app.none")}</option>
            {techniques.map((x) => <option key={x.id} value={x.id}>{x.brandName}</option>)}
          </select>
        </Field>
        <Field label={t("content.sort")}><input className={ui.input} name="sort" type="number" defaultValue={value?.sort ?? 0} /></Field>
        <div className="space-y-2 pt-6 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="showOnHome" defaultChecked={value?.showOnHome ?? false} />{t("content.showOnHome")}</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="isSample" defaultChecked={value?.isSample ?? false} />{t("content.sampleFlag")}</label>
        </div>
      </div>
      <p className={ui.hint}>{t("content.sampleHint")}</p>
    </div>
  );
}
