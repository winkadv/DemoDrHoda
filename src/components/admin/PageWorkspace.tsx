"use client";

import { useId, useState, type ReactNode } from "react";
import { adminT, type AdminLocale } from "@/i18n/admin";

export function PageWorkspace({ locale, content, settings }: { locale: AdminLocale; content?: ReactNode; settings: ReactNode }) {
  const [tab, setTab] = useState(content ? "content" : "settings");
  const id = useId();
  const t = adminT(locale);
  const tabs = content ? ["content", "settings"] : ["settings"];
  return <div>
    {content && <div className="admin-tabs" role="tablist" aria-label={t("design.pageContent")}>{tabs.map((item) => <button key={item} id={`${id}-${item}`} type="button" role="tab" className="admin-tab" tabIndex={tab === item ? 0 : -1} aria-selected={tab === item} aria-current={tab === item ? "page" : undefined} aria-controls={`${id}-${item}-panel`} onClick={() => setTab(item)} onKeyDown={(event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? "content" : event.key === "End" ? "settings" : tab === "content" ? "settings" : "content";
      setTab(next);
      document.getElementById(`${id}-${next}`)?.focus();
    }}>{t(item === "content" ? "design.pageContent" : "design.pageSettings")}</button>)}</div>}
    {content && <div id={`${id}-content-panel`} role="tabpanel" aria-labelledby={`${id}-content`} hidden={tab !== "content"}>{content}</div>}
    <div id={`${id}-settings-panel`} role={content ? "tabpanel" : undefined} aria-labelledby={content ? `${id}-settings` : undefined} hidden={tab !== "settings"}>{settings}</div>
  </div>;
}
