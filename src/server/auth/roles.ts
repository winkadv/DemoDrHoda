import { and, asc, eq, isNull } from "drizzle-orm";
import * as s from "@/server/db/schema";
import type { Db } from "@/server/queries";
import type { Principal } from "@/server/rbac/principal";
import { isPermission, type Permission } from "@/server/rbac/permissions";
import { audit, revokeAllSessions } from "./accounts";

/** Roles are named permission sets (plan 9.3). Removing a permission archives the pair; nothing is deleted. */

const KEY = /^[a-z][a-z0-9_]{2,39}$/;
export type RoleResult = { ok: true; roleId: string } | { ok: false; error: string };

function checkPerms(actor: Principal, permissions: string[]): string | null {
  for (const p of permissions) {
    if (!isPermission(p)) return "unknownPermission";
    // A role is clinic-neutral (the clinic is chosen when it is assigned): the actor must hold the
    // permission; user and role management can be put in a role only by the Owner.
    if (actor.isOwner) continue;
    if (p.startsWith("role.") || p.startsWith("user.") || !actor.grants[p]) return "notAllowedToGrant";
  }
  return null;
}

export async function listRoles(db: Db) {
  const roles = await db.select().from(s.role).where(isNull(s.role.archivedAt)).orderBy(asc(s.role.createdAt));
  const pairs = await db.select().from(s.rolePermission).where(isNull(s.rolePermission.archivedAt));
  const members = await db.select({ roleId: s.userRole.roleId, userId: s.userRole.userId }).from(s.userRole).where(isNull(s.userRole.archivedAt));
  return roles.map((r) => ({
    ...r,
    permissions: pairs.filter((p) => p.roleId === r.id).map((p) => p.permissionKey).filter(isPermission),
    members: new Set(members.filter((m) => m.roleId === r.id).map((m) => m.userId)).size,
  }));
}

export async function createRole(db: Db, actor: Principal, input: { key: string; nameEn: string; nameAr: string; permissions: string[] }): Promise<RoleResult> {
  const key = String(input.key ?? "").trim();
  if (!KEY.test(key)) return { ok: false, error: "badKey" };
  const name = { en: String(input.nameEn ?? "").trim().slice(0, 60), ar: String(input.nameAr ?? "").trim().slice(0, 60) };
  if (!name.en || !name.ar) return { ok: false, error: "badName" };
  const [taken] = await db.select({ id: s.role.id }).from(s.role).where(eq(s.role.key, key));
  if (taken) return { ok: false, error: "keyTaken" };
  const problem = checkPerms(actor, input.permissions);
  if (problem) return { ok: false, error: problem };
  const [role] = await db.insert(s.role).values({ key, name, isSystem: false }).returning({ id: s.role.id });
  if (input.permissions.length) await db.insert(s.rolePermission).values(input.permissions.map((p) => ({ roleId: role!.id, permissionKey: p })));
  await audit(db, { actorId: actor.userId, action: "role.created", entityType: "role", entityId: role!.id, diff: { key, permissions: input.permissions } });
  return { ok: true, roleId: role!.id };
}

/** Sets a role's names and permission set; members are signed out so the change applies at once. */
export async function updateRole(db: Db, actor: Principal, roleId: string, input: { nameEn: string; nameAr: string; permissions: string[] }, now = new Date()): Promise<RoleResult> {
  const [role] = await db.select().from(s.role).where(and(eq(s.role.id, roleId), isNull(s.role.archivedAt)));
  if (!role) return { ok: false, error: "unknownRole" };
  if (role.isSystem) return { ok: false, error: "system" };
  const name = { en: String(input.nameEn ?? "").trim().slice(0, 60), ar: String(input.nameAr ?? "").trim().slice(0, 60) };
  if (!name.en || !name.ar) return { ok: false, error: "badName" };
  const wanted = [...new Set(input.permissions)];
  const problem = checkPerms(actor, wanted);
  if (problem) return { ok: false, error: problem };
  const existing = await db.select().from(s.rolePermission).where(eq(s.rolePermission.roleId, roleId));
  await db.transaction(async (tx) => {
    await tx.update(s.role).set({ name }).where(eq(s.role.id, roleId));
    for (const e of existing) {
      const keep = wanted.includes(e.permissionKey);
      if (keep && e.archivedAt) await tx.update(s.rolePermission).set({ archivedAt: null, archivedBy: null }).where(and(eq(s.rolePermission.roleId, roleId), eq(s.rolePermission.permissionKey, e.permissionKey)));
      if (!keep && !e.archivedAt) await tx.update(s.rolePermission).set({ archivedAt: now, archivedBy: actor.userId }).where(and(eq(s.rolePermission.roleId, roleId), eq(s.rolePermission.permissionKey, e.permissionKey)));
    }
    const fresh = wanted.filter((p) => !existing.some((e) => e.permissionKey === p));
    if (fresh.length) await tx.insert(s.rolePermission).values(fresh.map((p) => ({ roleId, permissionKey: p })));
  });
  const members = await db.select({ userId: s.userRole.userId }).from(s.userRole).where(and(eq(s.userRole.roleId, roleId), isNull(s.userRole.archivedAt)));
  for (const m of new Set(members.map((x) => x.userId))) await revokeAllSessions(db, m, now);
  await audit(db, { actorId: actor.userId, action: "role.updated", entityType: "role", entityId: roleId, diff: { name, permissions: wanted } });
  return { ok: true, roleId };
}

export async function archiveRole(db: Db, actor: Principal, roleId: string, now = new Date()): Promise<RoleResult> {
  const [role] = await db.select().from(s.role).where(and(eq(s.role.id, roleId), isNull(s.role.archivedAt)));
  if (!role) return { ok: false, error: "unknownRole" };
  if (role.isSystem) return { ok: false, error: "system" };
  await db.update(s.role).set({ archivedAt: now, archivedBy: actor.userId }).where(eq(s.role.id, roleId));
  const members = await db.select({ userId: s.userRole.userId }).from(s.userRole).where(and(eq(s.userRole.roleId, roleId), isNull(s.userRole.archivedAt)));
  for (const m of new Set(members.map((x) => x.userId))) await revokeAllSessions(db, m, now);
  await audit(db, { actorId: actor.userId, action: "role.archived", entityType: "role", entityId: roleId });
  return { ok: true, roleId };
}

export type { Permission };
