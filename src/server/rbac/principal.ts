import { and, eq, inArray, isNull } from "drizzle-orm";
import * as s from "@/server/db/schema";
import type { Db } from "@/server/queries";
import { ALL_PERMISSIONS, isClinicScoped, isPermission, type Permission } from "./permissions";

/**
 * The signed-in staff member and what they may do (plan 9.3). Effective permissions are the union
 * of the user's roles and direct grants; each grant covers all clinics ("*") or a list of clinics.
 * There are no deny rules. The Owner role holds every permission for all clinics.
 */
export type Scope = "*" | string[];
export interface Principal {
  userId: string;
  name: string;
  username: string;
  adminLocale: "ar" | "en";
  isOwner: boolean;
  mustChangePassword: boolean;
  grants: Partial<Record<Permission, Scope>>;
}

const merge = (a: Scope | undefined, clinicId: string | null): Scope => {
  if (a === "*" || clinicId === null) return "*";
  return [...new Set([...(a ?? []), clinicId])];
};

/** Builds the principal for an active user; null when the user does not exist or is disabled (unless includeDisabled, used only to judge who may manage whom). */
export async function loadPrincipal(db: Db, userId: string, opts: { includeDisabled?: boolean } = {}): Promise<Principal | null> {
  const [u] = await db.select().from(s.user).where(eq(s.user.id, userId));
  if (!u || (u.disabledAt && !opts.includeDisabled)) return null;
  const roleRows = await db
    .select({ roleKey: s.role.key, roleId: s.role.id, clinicId: s.userRole.clinicId })
    .from(s.userRole)
    .innerJoin(s.role, eq(s.role.id, s.userRole.roleId))
    .where(and(eq(s.userRole.userId, userId), isNull(s.userRole.archivedAt), isNull(s.role.archivedAt)));
  const rolePerms = roleRows.length
    ? await db.select().from(s.rolePermission).where(and(inArray(s.rolePermission.roleId, roleRows.map((r) => r.roleId)), isNull(s.rolePermission.archivedAt)))
    : [];
  const direct = await db.select().from(s.userPermission).where(and(eq(s.userPermission.userId, userId), isNull(s.userPermission.archivedAt)));

  const isOwner = roleRows.some((r) => r.roleKey === "owner");
  const grants: Partial<Record<Permission, Scope>> = {};
  if (isOwner) for (const p of ALL_PERMISSIONS) grants[p] = "*";
  for (const r of roleRows) {
    for (const rp of rolePerms.filter((x) => x.roleId === r.roleId)) {
      if (isPermission(rp.permissionKey)) grants[rp.permissionKey] = merge(grants[rp.permissionKey], r.clinicId);
    }
  }
  for (const d of direct) if (isPermission(d.permissionKey)) grants[d.permissionKey] = merge(grants[d.permissionKey], d.clinicId);

  return { userId: u.id, name: u.name, username: u.username ?? "", adminLocale: u.adminLocale, isOwner, mustChangePassword: u.mustChangePassword, grants };
}

/**
 * True when the principal holds the permission. For clinic-scoped permissions with a clinic, the
 * grant must cover that clinic; without a clinic, any grant of the permission counts (list pages
 * then filter rows with clinicsFor).
 */
export function can(p: Principal | null, permission: Permission, clinicId?: string | null): boolean {
  if (!p || p.mustChangePassword) return false;
  const scope = p.grants[permission];
  if (!scope) return false;
  if (!isClinicScoped(permission) || !clinicId) return true;
  return scope === "*" || scope.includes(clinicId);
}

/** Clinics the principal may see for a clinic-scoped permission: "*" or a list (possibly empty). */
export function clinicsFor(p: Principal | null, permission: Permission): Scope {
  if (!p || p.mustChangePassword) return [];
  return p.grants[permission] ?? [];
}

/**
 * Anti-escalation (plan 9.3): a user may grant a permission only for a scope they hold themselves;
 * only the Owner grants all-clinic scope for clinic-scoped permissions, or user and role management.
 */
export function canGrant(actor: Principal, permission: Permission, clinicId: string | null): boolean {
  if (actor.isOwner) return true;
  if (permission.startsWith("role.") || permission.startsWith("user.")) return false;
  const scope = actor.grants[permission];
  if (!scope) return false;
  if (!isClinicScoped(permission)) return true;
  if (clinicId === null) return false;
  return scope === "*" || scope.includes(clinicId);
}
