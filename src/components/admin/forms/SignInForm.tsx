"use client";

import { useActionState } from "react";
import type { AdminKey } from "@/i18n/admin";
import { signInAction } from "@/server/actions/admin/session";
import { Field, Message, ui } from "../ui";

export function SignInForm({ dict }: { dict: Record<AdminKey, string> }) {
  const [state, action, pending] = useActionState(signInAction, null);
  return (
    <form action={action} className={`${ui.card} space-y-4`}>
      <h1 className="text-xl font-semibold">{dict["signin.title"]}</h1>
      <Message kind="error" text={state?.error ? dict[`signin.error.${state.error}` as AdminKey] ?? dict["app.error"] : null} />
      <Field label={dict["signin.username"]}><input className={ui.input} name="username" autoComplete="username" required dir="ltr" autoCapitalize="none" /></Field>
      <Field label={dict["signin.password"]}><input className={ui.input} name="password" type="password" autoComplete="current-password" required dir="ltr" /></Field>
      <button className={`${ui.btn} w-full`} type="submit" disabled={pending}>{dict["signin.submit"]}</button>
    </form>
  );
}
