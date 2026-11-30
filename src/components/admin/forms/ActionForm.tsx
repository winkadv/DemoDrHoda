"use client";

import { useActionState, type ReactNode } from "react";
import type { AdminKey } from "@/i18n/admin";
import type { FormState } from "@/server/actions/admin/session";
import { Message, ui } from "../ui";

/**
 * A form posting to a server action, with the error or success message from the dictionary and,
 * when the action returns one, the one-time password shown once (plan 9.3).
 */
export function ActionForm({ action, dict, errorPrefix, submit, children, danger, confirm, className, hidden }: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  dict: Record<AdminKey, string>;
  errorPrefix: string;
  submit: string;
  children?: ReactNode;
  danger?: boolean;
  confirm?: string;
  className?: string;
  hidden?: Record<string, string>;
}) {
  const [state, run, pending] = useActionState(action, null);
  const error = state?.error ? (dict[`${errorPrefix}${state.error}` as AdminKey] ?? dict["app.error"]) : null;
  const temp = state?.data?.temporaryPassword;
  return (
    <form
      action={run}
      className={`admin-action-form ${className ?? "space-y-4"}`}
      aria-busy={pending}
      onInvalidCapture={(event) => {
        const input = event.target as HTMLInputElement;
        let details = input.closest("details");
        while (details) { details.open = true; details = details.parentElement?.closest("details") ?? null; }
      }}
      onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}
    >
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <Message kind="error" text={pending ? null : error} />
      {state?.ok && !pending && !temp && <Message kind="ok" text={dict["app.saved"]} />}
      {temp && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-4" role="status">
          <p className="font-medium">{dict["users.tempTitle"]}</p>
          <p className="my-2 select-all font-mono text-lg tracking-wide" dir="ltr" data-temp-password>{temp}</p>
          <p className="text-sm">{dict["users.tempText"]}</p>
        </div>
      )}
      {children}
      <div className="admin-form-actions"><button type="submit" disabled={pending} className={danger ? ui.btnDanger : ui.btn}>{pending ? dict["ux.saving"] : submit}</button></div>
    </form>
  );
}
