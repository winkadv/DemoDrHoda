"use client";

import { useActionState, useState } from "react";
import { adminDict, adminT, type AdminLocale, type AdminKey } from "@/i18n/admin";
import { bookingStatusAction, leadStatusAction } from "@/server/actions/admin/operations";
import { ui } from "./ui";

export function StatusEditor({ id, value, kind, locale }: { id: string; value: string; kind: "booking" | "lead"; locale: AdminLocale }) {
  const t = adminT(locale);
  const [choice, setChoice] = useState({ value, selected: value });
  const selected = choice.value === value ? choice.selected : value;
  const [state, action, pending] = useActionState(kind === "booking" ? bookingStatusAction : leadStatusAction, null);
  const options = kind === "booking" ? ["new", "contacted", "confirmed", "cancelled"] : ["new", "contacted"];
  return <form action={action} className="admin-status-editor" aria-label={t("booking.changeStatus")}>
    <input type="hidden" name="id" value={id} />
    <div><select className={ui.input} name="status" value={selected} disabled={pending} onChange={(e) => setChoice({ value, selected: e.target.value })} aria-label={t("booking.newStatus")}>
      {options.map((s) => <option key={s} value={s}>{t(`${kind}.status.${s}` as AdminKey)}</option>)}
    </select><button type="submit" className={ui.btnGhost} disabled={pending || selected === value}>{pending ? t("ux.saving") : t("ux.update")}</button></div>
    {state?.error && !pending && <span role="alert" className="text-xs text-red-700">{adminDict(locale)[`booking.error.${state.error}` as AdminKey] ?? t("app.error")}</span>}
    {state?.ok && !pending && selected === value && <span role="status" className="text-xs text-emerald-700">{t("app.saved")}</span>}
  </form>;
}
