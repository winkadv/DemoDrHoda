"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { adminT, type AdminLocale } from "@/i18n/admin";

/** Both languages stay mounted so a save always submits the complete bilingual record. */
export function LanguageFields({ locale = "ar", ar, en }: { locale?: AdminLocale; ar: ReactNode; en: ReactNode }) {
  const [language, setLanguage] = useState(locale);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const t = adminT(locale);
  return <div className="admin-language-fields" ref={root} onInvalidCapture={(event) => {
    const input = event.target as HTMLInputElement;
    const pane = input.closest<HTMLElement>("[data-language]");
    if (!pane) return;
    const details = input.closest("details");
    if (details) details.open = true;
    if (pane.hidden) {
      event.preventDefault();
      setLanguage(pane.dataset.language as AdminLocale);
      requestAnimationFrame(() => { input.focus(); input.reportValidity(); });
    }
  }}>
    <div className="admin-language-control" role="tablist" aria-label={t("editor.language")}>
      {(["ar", "en"] as const).map((lang) => <button key={lang} id={`${id}-tab-${lang}`} type="button" role="tab" aria-selected={language === lang} aria-controls={`${id}-pane-${lang}`} tabIndex={language === lang ? 0 : -1} lang={lang}
        onClick={() => setLanguage(lang)} onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === "Home" ? "ar" : event.key === "End" ? "en" : language === "ar" ? "en" : "ar";
          setLanguage(next);
          root.current?.querySelector<HTMLButtonElement>(`[id="${id}-tab-${next}"]`)?.focus();
        }}>{lang === "ar" ? "العربية" : "English"}</button>)}
    </div>
    {(["ar", "en"] as const).map((lang) => <div key={lang} id={`${id}-pane-${lang}`} role="tabpanel" aria-labelledby={`${id}-tab-${lang}`} hidden={language !== lang} data-language={lang} dir={lang === "ar" ? "rtl" : "ltr"}>{lang === "ar" ? ar : en}</div>)}
  </div>;
}
