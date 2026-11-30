"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db/client";
import { authorize } from "@/server/rbac/guard";
import { createAccount, resetPassword, setAccess, setActive, updateProfile, type GrantInput, type RoleInput } from "@/server/auth/accounts";
import { archiveRole, createRole, updateRole } from "@/server/auth/roles";
import { isPermission } from "@/server/rbac/permissions";
import type { FormState } from "./session";

/** Reads role and permission checkboxes: role:<id>, roleClinic:<id>, perm:<key>, permClinic:<key>. */
function parseAccess(form: FormData): { roles: RoleInput[]; grants: GrantInput[] } {
  const roles: RoleInput[] = [];
  const grants: GrantInput[] = [];
  for (const [k, v] of form.entries()) {
    if (k.startsWith("role:") && v === "on") roles.push({ roleId: k.slice(5), clinicId: String(form.get(`roleClinic:${k.slice(5)}`) ?? "") || null });
    if (k.startsWith("perm:") && v === "on" && isPermission(k.slice(5))) grants.push({ permission: k.slice(5), clinicId: String(form.get(`permClinic:${k.slice(5)}`) ?? "") || null });
  }
  return { roles, grants };
}
const permissionList = (form: FormData) => [...form.keys()].filter((k) => k.startsWith("perm:") && form.get(k) === "on").map((k) => k.slice(5));

export async function createUserAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await authorize("user.create");
  const res = await createAccount(db(), actor, { name: String(form.get("name") ?? ""), username: String(form.get("username") ?? ""), adminLocale: form.get("adminLocale") === "en" ? "en" : "ar", ...parseAccess(form) });
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/users");
  return { ok: true, data: { userId: res.userId, temporaryPassword: res.temporaryPassword ?? "" } };
}

export async function saveAccessAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await authorize("user.edit");
  const res = await setAccess(db(), actor, String(form.get("userId") ?? ""), parseAccess(form));
  if (!res.ok) return { error: res.error };
  revalidatePath(`/admin/users/${res.userId}`);
  return { ok: true };
}

export async function saveProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await authorize("user.edit");
  const res = await updateProfile(db(), actor, String(form.get("userId") ?? ""), { name: String(form.get("name") ?? ""), adminLocale: form.get("adminLocale") === "en" ? "en" : "ar" });
  if (!res.ok) return { error: res.error };
  revalidatePath(`/admin/users/${res.userId}`);
  return { ok: true };
}

export async function setActiveAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await authorize("user.deactivate");
  const res = await setActive(db(), actor, String(form.get("userId") ?? ""), form.get("active") === "1");
  if (!res.ok) return { error: res.error };
  revalidatePath(`/admin/users/${res.userId}`);
  return { ok: true };
}

export async function resetPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await authorize("user.reset_password");
  const res = await resetPassword(db(), actor, String(form.get("userId") ?? ""));
  if (!res.ok) return { error: res.error };
  return { ok: true, data: { temporaryPassword: res.temporaryPassword ?? "" } };
}

export async function createRoleAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await authorize("role.create");
  const res = await createRole(db(), actor, { key: String(form.get("key") ?? ""), nameEn: String(form.get("nameEn") ?? ""), nameAr: String(form.get("nameAr") ?? ""), permissions: permissionList(form) });
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/roles");
  return { ok: true, data: { roleId: res.roleId } };
}

export async function updateRoleAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await authorize("role.edit");
  const res = await updateRole(db(), actor, String(form.get("roleId") ?? ""), { nameEn: String(form.get("nameEn") ?? ""), nameAr: String(form.get("nameAr") ?? ""), permissions: permissionList(form) });
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/roles");
  return { ok: true };
}

export async function archiveRoleAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await authorize("role.delete");
  const res = await archiveRole(db(), actor, String(form.get("roleId") ?? ""));
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/roles");
  return { ok: true };
}
