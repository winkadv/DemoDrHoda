import { and, asc, desc, eq, isNull } from "drizzle-orm";
import * as s from "@/server/db/schema";
import type { Db } from "@/server/queries";
import { isPermission } from "@/server/rbac/permissions";

/** Read models for the Staff accounts pages (data only; callers authorize first). */
export async function listUsers(db: Db) {
  const users = await db.select().from(s.user).orderBy(asc(s.user.createdAt));
  const roles = await db.select({ userId: s.userRole.userId, key: s.role.key, name: s.role.name, clinicId: s.userRole.clinicId })
    .from(s.userRole).innerJoin(s.role, eq(s.role.id, s.userRole.roleId)).where(and(isNull(s.userRole.archivedAt), isNull(s.role.archivedAt)));
  return users.map((u) => ({
    id: u.id, name: u.name, username: u.username ?? "", disabledAt: u.disabledAt, lastLoginAt: u.lastLoginAt, mustChangePassword: u.mustChangePassword,
    roles: roles.filter((r) => r.userId === u.id),
  }));
}

export async function getUser(db: Db, id: string) {
  const [u] = await db.select().from(s.user).where(eq(s.user.id, id));
  if (!u) return null;
  const roles = await db.select({ roleId: s.userRole.roleId, clinicId: s.userRole.clinicId }).from(s.userRole).where(and(eq(s.userRole.userId, id), isNull(s.userRole.archivedAt)));
  const grants = await db.select({ permission: s.userPermission.permissionKey, clinicId: s.userPermission.clinicId }).from(s.userPermission).where(and(eq(s.userPermission.userId, id), isNull(s.userPermission.archivedAt)));
  return { id: u.id, name: u.name, username: u.username ?? "", adminLocale: u.adminLocale, disabledAt: u.disabledAt, lastLoginAt: u.lastLoginAt, mustChangePassword: u.mustChangePassword, roles, grants: grants.filter((g) => isPermission(g.permission)) };
}

export async function clinicOptions(db: Db, locale: "ar" | "en") {
  return db.select({ id: s.clinic.id, key: s.clinic.key, name: s.clinicTranslation.shortName })
    .from(s.clinic).innerJoin(s.clinicTranslation, and(eq(s.clinicTranslation.clinicId, s.clinic.id), eq(s.clinicTranslation.locale, locale)))
    .where(isNull(s.clinic.archivedAt)).orderBy(asc(s.clinic.sort));
}

export async function auditEntries(db: Db, limit = 200) {
  return db.select({ id: s.auditLog.id, actorId: s.auditLog.actorId, action: s.auditLog.action, entityType: s.auditLog.entityType, entityId: s.auditLog.entityId, createdAt: s.auditLog.createdAt, actorName: s.user.name })
    .from(s.auditLog).leftJoin(s.user, eq(s.user.id, s.auditLog.actorId)).orderBy(desc(s.auditLog.createdAt)).limit(limit);
}
