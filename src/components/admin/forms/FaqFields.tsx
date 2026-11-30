import type { AdminTranslator } from "@/i18n/admin";
import { Field, ui } from "../ui";
import { LanguageFields } from "../LanguageFields";

type Side = { question: string; shortAnswer: string; slug: string } | null;

export function FaqFields({ t, locale = "ar", value }: { t: AdminTranslator; locale?: "ar" | "en"; value: { showOnHome: boolean; sort: number; ar: Side; en: Side } | null }) {
  return (
    <div className="space-y-4">
      <LanguageFields locale={locale} {...Object.fromEntries((["ar", "en"] as const).map((l) => [l, (
          <div key={l} className="space-y-3" dir={l === "ar" ? "rtl" : "ltr"}>
            <p className="text-sm font-medium">{l === "ar" ? t("content.arabic") : t("content.english")}</p>
            <Field label={t("faq.question")}><input className={ui.input} name={`${l}.question`} required defaultValue={value?.[l]?.question} /></Field>
            <Field label={t("faq.answer")}><textarea className={ui.input} name={`${l}.answer`} rows={5} required defaultValue={value?.[l]?.shortAnswer} /></Field>
            <Field label={t("content.slug")} hint={t("content.slugHint")}><input className={ui.input} name={`${l}.slug`} required dir="ltr" defaultValue={value?.[l]?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" /></Field>
          </div>
        )])) as { ar: React.ReactNode; en: React.ReactNode }} />
      <div className="flex flex-wrap items-end gap-6">
        <Field label={t("content.sort")}><input className={ui.input} name="sort" type="number" defaultValue={value?.sort ?? 0} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="showOnHome" defaultChecked={value?.showOnHome ?? false} />{t("content.showOnHome")}</label>
      </div>
    </div>
  );
}
