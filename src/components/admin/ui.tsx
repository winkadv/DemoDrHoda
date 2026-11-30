import type { ReactNode } from "react";

/** Shared admin styles (plain Tailwind, admin.css). */
export const ui = {
  btn: "admin-btn admin-btn-primary", btnGhost: "admin-btn admin-btn-secondary", btnDanger: "admin-btn admin-btn-danger",
  input: "admin-input", label: "admin-label", hint: "admin-hint", card: "admin-panel",
  table: "admin-table", th: "admin-th", td: "admin-td", link: "admin-link",
  badge: "admin-badge", badgeWarn: "admin-badge admin-badge-warn", badgeMuted: "admin-badge admin-badge-muted",
  error: "admin-message admin-message-error", ok: "admin-message admin-message-ok",
};

export function PageHeader({ title, actions, description }: { title: string; actions?: ReactNode; description?: string }) {
  return (
    <div className="admin-page-header">
      <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className={ui.label}>{label}</span>
      {children}
      {hint && <span className={ui.hint}>{hint}</span>}
    </label>
  );
}

export function Message({ kind, text }: { kind: "ok" | "error"; text?: string | null }) {
  if (!text) return null;
  return <p role={kind === "error" ? "alert" : "status"} className={kind === "ok" ? ui.ok : ui.error}>{text}</p>;
}
