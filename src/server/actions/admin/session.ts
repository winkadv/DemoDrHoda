"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { changePassword, revokeSession, signIn } from "@/server/auth/accounts";
import { hashIp } from "@/server/crypto";
import { limiter } from "@/server/rate-limit";
import { clientIp, piiKeys } from "@/server/request";
import { cookieOptions, LANG_COOKIE_ADMIN, requestMeta, requireUser, SESSION_COOKIE } from "@/server/rbac/guard";

export type FormState = { ok?: boolean; error?: string; data?: Record<string, string> } | null;

/** PUBLIC: the only admin action that runs without a session (signing in). */
export async function signInAction(_prev: FormState, form: FormData): Promise<FormState> {
  const ipHash = hashIp(await clientIp(), piiKeys().bidxKey);
  const res = await signIn(db(), { username: String(form.get("username") ?? ""), password: String(form.get("password") ?? "") }, { ipHash, userAgent: (await requestMeta()).userAgent, limiter: limiter() });
  if (!res.ok) return { error: res.error };
  (await cookies()).set(SESSION_COOKIE, res.token, cookieOptions());
  revalidatePath("/admin", "layout");
  redirect(res.mustChangePassword ? "/admin/password" : "/admin");
}

export async function signOutAction() {
  await requireUser({ allowPasswordChange: true });
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await revokeSession(db(), token);
  jar.delete(SESSION_COOKIE);
  revalidatePath("/admin", "layout");
  redirect("/admin/sign-in");
}

export async function switchLanguageAction() {
  const p = await requireUser({ allowPasswordChange: true });
  const next = p.adminLocale === "ar" ? "en" : "ar";
  await db().update(s.user).set({ adminLocale: next }).where(eq(s.user.id, p.userId));
  (await cookies()).set(LANG_COOKIE_ADMIN, next, { ...cookieOptions(), httpOnly: false, maxAge: 31_536_000 });
  // The document language and direction change, so every admin layout renders again.
  revalidatePath("/admin", "layout");
  redirect("/admin");
}

export async function changePasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await requireUser({ allowPasswordChange: true });
  const res = await changePassword(db(), p.userId, { current: String(form.get("current") ?? ""), next: String(form.get("next") ?? ""), confirm: String(form.get("confirm") ?? "") });
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin", "layout");
  redirect("/admin?password=changed");
}
