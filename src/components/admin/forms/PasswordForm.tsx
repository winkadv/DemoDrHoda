"use client";

import { useActionState } from "react";
import type { AdminKey } from "@/i18n/admin";
import { changePasswordAction } from "@/server/actions/admin/session";
import { Field, Message, ui } from "../ui";

export function PasswordForm({ dict, forced }: { dict: Record<AdminKey, string>; forced: boolean }) {
  const [state, action, pending] = useActionState(changePasswordAction, null);
  return (
    <form action={action} className={`${ui.card} space-y-4`}>
      <h1 className="text-xl font-semibold">{dict["password.title"]}</h1>
      {forced && <p className="text-sm text-brand-ink/70">{dict["password.intro"]}</p>}
      <Message kind="error" text={state?.error ? dict[`password.error.${state.error}` as AdminKey] ?? dict["app.error"] : null} />
      <Field label={dict["password.current"]}><input className={ui.input} name="current" type="password" autoComplete="current-password" required dir="ltr" /></Field>
      <Field label={dict["password.next"]} hint={dict["password.hint"]}><input className={ui.input} name="next" type="password" autoComplete="new-password" minLength={12} required dir="ltr" /></Field>
      <Field label={dict["password.confirm"]}><input className={ui.input} name="confirm" type="password" autoComplete="new-password" minLength={12} required dir="ltr" /></Field>
      <button className={`${ui.btn} w-full`} type="submit" disabled={pending}>{dict["password.submit"]}</button>
    </form>
  );
}
