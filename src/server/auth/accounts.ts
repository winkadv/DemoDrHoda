import { and, eq, gt, isNull } from "drizzle-orm";
import * as s from "@/server/db/schema";
import type { Db } from "@/server/queries";
import { uuidv7 } from "@/server/db/uuid";
import { canGrant, loadPrincipal, type Principal } from "@/server/rbac/principal";
import { isPermission, type Permission } from "@/server/rbac/permissions";
import { HOUR, type RateLimiter } from "@/server/rate-limit";
import { dummyHash, generateTemporaryPassword, hashPassword, passwordProblem, verifyPassword } from "./password";
import { newToken, tokenId } from "./tokens";

/**
 * Staff accounts and sessions (plan 9.3, v0.8). Pure functions over a Drizzle handle so integration
 * tests run them against real Postgres; the Next.js layer (guard.ts) only adds cookies and 404s.
 * Nothing here deletes rows: deactivation, revocation and archiving are column updates.
 */

/**
 * Session policy (owner decision, v0.8.1): a session ends after 24 hours without dashboard activity,
 * and in any case 7 days after sign-in, even when used every day. Every authenticated request
 * slides the inactivity window (written at most once a minute); the 7-day limit never moves.
 */
export const SESSION_IDLE_MS = 24 * HOUR;
export const SESSION_ABSOLUTE_MS = 7 * 24 * HOUR;
/** How often lastSeenAt is written while the dashboard is in use. */
export const SESSION_TOUCH_MS = 60_000;
export const LOCKOUT = { failures: 5, minutes: 15, perIpHour: 20 } as const;

export async function audit(db: Db, entry: { actorId: string | null; action: string; entityType: string; entityId?: string | null; diff?: unknown; ipHash?: string | null }) {
  await db.insert(s.auditLog).values({ actorId: entry.actorId, action: entry.action, entityType: entry.entityType, entityId: entry.entityId ?? null, diff: entry.diff ?? null, ipHash: entry.ipHash ?? null });
}

export const normalizeUsername = (u: string) => u.trim().toLowerCase();
const USERNAME = /^[a-z0-9][a-z0-9._-]{2,39}$/;

/* ------------------------------------------------------------------ sessions */

export async function createSession(db: Db, userId: string, meta: { ipHash?: string | null; userAgent?: string | null } = {}, now = new Date()) {
  const token = newToken();
  await db.insert(s.adminSession).values({ id: tokenId(token), userId, createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + SESSION_ABSOLUTE_MS), ipHash: meta.ipHash ?? null, userAgent: meta.userAgent?.slice(0, 200) ?? null });
  return token;
}

/** The user behind a session token, or null when the session is unknown, revoked, expired, idle too long, or the user is disabled. */
export async function resolveSession(db: Db, token: string | undefined | null, now = new Date()): Promise<{ sessionId: string; userId: string } | null> {
  if (!token || token.length > 100) return null;
  const id = tokenId(token);
  const [row] = await db.select({ session: s.adminSession, disabledAt: s.user.disabledAt }).from(s.adminSession).innerJoin(s.user, eq(s.user.id, s.adminSession.userId)).where(eq(s.adminSession.id, id));
  if (!row || row.session.revokedAt || row.disabledAt) return null;
  if (row.session.expiresAt.getTime() <= now.getTime()) return null;
  if (now.getTime() - row.session.lastSeenAt.getTime() > SESSION_IDLE_MS) return null;
  // Sliding inactivity window; the absolute expiry (expiresAt) is never extended.
  if (now.getTime() - row.session.lastSeenAt.getTime() > SESSION_TOUCH_MS) await db.update(s.adminSession).set({ lastSeenAt: now }).where(eq(s.adminSession.id, id));
  return { sessionId: id, userId: row.session.userId };
}

export async function revokeSession(db: Db, token: string, now = new Date()) {
  await db.update(s.adminSession).set({ revokedAt: now }).where(and(eq(s.adminSession.id, tokenId(token)), isNull(s.adminSession.revokedAt)));
}

export async function revokeAllSessions(db: Db, userId: string, now = new Date()) {
  await db.update(s.adminSession).set({ revokedAt: now }).where(and(eq(s.adminSession.userId, userId), isNull(s.adminSession.revokedAt), gt(s.adminSession.expiresAt, now)));
}

/* ------------------------------------------------------------------ sign-in */

export type SignInResult = { ok: true; userId: string; mustChangePassword: boolean; token: string } | { ok: false; error: "invalid" | "locked" | "rate_limited" };

/**
 * Username + password. Same answer for an unknown user and a wrong password (and a comparable
 * delay). After LOCKOUT.failures wrong passwords the account is locked for LOCKOUT.minutes.
 */
export async function signIn(db: Db, input: { username: string; password: string }, ctx: { ipHash: string; userAgent?: string | null; limiter: RateLimiter; now?: Date }): Promise<SignInResult> {
  const now = ctx.now ?? new Date();
  const ipKey = `signin:ip:${ctx.ipHash}`;
  if (!ctx.limiter.check(ipKey, LOCKOUT.perIpHour, HOUR, now.getTime())) return { ok: false, error: "rate_limited" };
  const username = normalizeUsername(String(input.username ?? "")).slice(0, 60);
  const password = String(input.password ?? "").slice(0, 200);
  const [u] = username ? await db.select().from(s.user).where(eq(s.user.username, username)) : [];
  if (!u || u.disabledAt || !u.passwordHash) {
    await verifyPassword(await dummyHash(), password);
    ctx.limiter.record(ipKey, now.getTime());
    return { ok: false, error: "invalid" };
  }
  if (u.lockedUntil && u.lockedUntil.getTime() > now.getTime()) return { ok: false, error: "locked" };
  if (!(await verifyPassword(u.passwordHash, password))) {
    ctx.limiter.record(ipKey, now.getTime());
    const failures = u.failedLogins + 1;
    const locked = failures >= LOCKOUT.failures;
    await db.update(s.user).set({ failedLogins: locked ? 0 : failures, lockedUntil: locked ? new Date(now.getTime() + LOCKOUT.minutes * 60_000) : u.lockedUntil }).where(eq(s.user.id, u.id));
    await audit(db, { actorId: u.id, action: locked ? "auth.locked" : "auth.failed", entityType: "user", entityId: u.id, ipHash: ctx.ipHash });
    return { ok: false, error: locked ? "locked" : "invalid" };
  }
  await db.update(s.user).set({ failedLogins: 0, lockedUntil: null, lastLoginAt: now }).where(eq(s.user.id, u.id));
  const token = await createSession(db, u.id, { ipHash: ctx.ipHash, userAgent: ctx.userAgent }, now);
  await audit(db, { actorId: u.id, action: "auth.signed_in", entityType: "user", entityId: u.id, ipHash: ctx.ipHash });
  return { ok: true, userId: u.id, mustChangePassword: u.mustChangePassword, token };
}

/** Choosing a new password (forced at first sign-in and after a reset, or voluntary). */
export async function changePassword(db: Db, userId: string, input: { current: string; next: string; confirm: string }, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  const [u] = await db.select().from(s.user).where(eq(s.user.id, userId));
  if (!u || u.disabledAt) return { ok: false, error: "invalid" };
  if (!(await verifyPassword(u.passwordHash, String(input.current ?? "")))) return { ok: false, error: "wrongCurrent" };
  const next = String(input.next ?? "");
  if (next !== String(input.confirm ?? "")) return { ok: false, error: "mismatch" };
  const problem = passwordProblem(next, { username: u.username });
  if (problem) return { ok: false, error: problem };
  if (await verifyPassword(u.passwordHash, next)) return { ok: false, error: "sameAsOld" };
  await db.update(s.user).set({ passwordHash: await hashPassword(next), mustChangePassword: false, passwordChangedAt: now, failedLogins: 0, lockedUntil: null }).where(eq(s.user.id, userId));
  await audit(db, { actorId: userId, action: "auth.password_changed", entityType: "user", entityId: userId });
  return { ok: true };
}

/* ------------------------------------------------------------------ account management */

export interface GrantInput { permission: string; clinicId: string | null }
export interface RoleInput { roleId: string; clinicId: string | null }

/** Checks that the actor may hand out every permission of the requested roles and grants. */
async function checkGrants(db: Db, actor: Principal, roles: RoleInput[], grants: GrantInput[]): Promise<string | null> {
  for (const g of grants) {
    if (!isPermission(g.permission)) return "unknownPermission";
    if (!canGrant(actor, g.permission, g.clinicId)) return "notAllowedToGrant";
  }
  for (const r of roles) {
    const [role] = await db.select().from(s.role).where(and(eq(s.role.id, r.roleId), isNull(s.role.archivedAt)));
    if (!role) return "unknownRole";
    if (role.key === "owner" && !actor.isOwner) return "notAllowedToGrant";
    const perms = await db.select().from(s.rolePermission).where(eq(s.rolePermission.roleId, r.roleId));
    for (const p of perms) if (isPermission(p.permissionKey) && !canGrant(actor, p.permissionKey, r.clinicId)) return "notAllowedToGrant";
  }
  return null;
}

/** The actor may manage a target only if they could have granted everything the target holds; never an Owner unless they are one. */
async function canManage(db: Db, actor: Principal, targetId: string): Promise<boolean> {
  if (actor.isOwner) return true;
  const target = await loadPrincipal(db, targetId, { includeDisabled: true });
  if (!target || target.isOwner) return false;
  return (Object.keys(target.grants) as Permission[]).every((p) => {
    const scope = target.grants[p]!;
    return scope === "*" ? canGrant(actor, p, null) : scope.every((c) => canGrant(actor, p, c));
  });
}

/** Number of active (not disabled) Owners, optionally ignoring one user. */
async function activeOwners(db: Db, exceptUserId?: string) {
  const rows = await db
    .select({ userId: s.userRole.userId })
    .from(s.userRole)
    .innerJoin(s.role, eq(s.role.id, s.userRole.roleId))
    .innerJoin(s.user, eq(s.user.id, s.userRole.userId))
    .where(and(eq(s.role.key, "owner"), isNull(s.userRole.archivedAt), isNull(s.user.disabledAt)));
  return new Set(rows.map((r) => r.userId).filter((id) => id !== exceptUserId)).size;
}

export type AccountResult = { ok: true; userId: string; temporaryPassword?: string } | { ok: false; error: string };

export async function createAccount(db: Db, actor: Principal, input: { name: string; username: string; adminLocale: "ar" | "en"; roles: RoleInput[]; grants: GrantInput[] }): Promise<AccountResult> {
  const username = normalizeUsername(input.username ?? "");
  const name = String(input.name ?? "").trim().slice(0, 120);
  if (!USERNAME.test(username)) return { ok: false, error: "badUsername" };
  if (name.length < 2) return { ok: false, error: "badName" };
  const [taken] = await db.select({ id: s.user.id }).from(s.user).where(eq(s.user.username, username));
  if (taken) return { ok: false, error: "usernameTaken" };
  const problem = await checkGrants(db, actor, input.roles, input.grants);
  if (problem) return { ok: false, error: problem };
  const temporaryPassword = generateTemporaryPassword();
  const id = uuidv7();
  await db.transaction(async (tx) => {
    await tx.insert(s.user).values({ id, name, username, adminLocale: input.adminLocale === "en" ? "en" : "ar", passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true, createdBy: actor.userId });
    if (input.roles.length) await tx.insert(s.userRole).values(input.roles.map((r) => ({ userId: id, roleId: r.roleId, clinicId: r.clinicId, grantedBy: actor.userId })));
    if (input.grants.length) await tx.insert(s.userPermission).values(input.grants.map((g) => ({ userId: id, permissionKey: g.permission, clinicId: g.clinicId, grantedBy: actor.userId })));
  });
  await audit(db, { actorId: actor.userId, action: "user.created", entityType: "user", entityId: id, diff: { username, roles: input.roles, grants: input.grants } });
  return { ok: true, userId: id, temporaryPassword };
}

/** Replaces the user's roles and direct grants (old rows are archived, never deleted) and signs them out. */
export async function setAccess(db: Db, actor: Principal, userId: string, input: { roles: RoleInput[]; grants: GrantInput[] }, now = new Date()): Promise<AccountResult> {
  if (userId === actor.userId && !actor.isOwner) return { ok: false, error: "cannotEditSelf" };
  if (!(await canManage(db, actor, userId))) return { ok: false, error: "notAllowed" };
  const problem = await checkGrants(db, actor, input.roles, input.grants);
  if (problem) return { ok: false, error: problem };
  // There is always at least one active Owner.
  const target = await loadPrincipal(db, userId, { includeDisabled: true });
  const [ownerRole] = await db.select().from(s.role).where(eq(s.role.key, "owner"));
  if (target?.isOwner && !input.roles.some((r) => r.roleId === ownerRole?.id) && (await activeOwners(db, userId)) === 0) return { ok: false, error: "lastOwner" };
  await db.transaction(async (tx) => {
    await tx.update(s.userRole).set({ archivedAt: now, archivedBy: actor.userId }).where(and(eq(s.userRole.userId, userId), isNull(s.userRole.archivedAt)));
    await tx.update(s.userPermission).set({ archivedAt: now, archivedBy: actor.userId }).where(and(eq(s.userPermission.userId, userId), isNull(s.userPermission.archivedAt)));
    if (input.roles.length) await tx.insert(s.userRole).values(input.roles.map((r) => ({ userId, roleId: r.roleId, clinicId: r.clinicId, grantedBy: actor.userId })));
    if (input.grants.length) await tx.insert(s.userPermission).values(input.grants.map((g) => ({ userId, permissionKey: g.permission, clinicId: g.clinicId, grantedBy: actor.userId })));
  });
  await revokeAllSessions(db, userId, now);
  await audit(db, { actorId: actor.userId, action: "user.access_changed", entityType: "user", entityId: userId, diff: input });
  return { ok: true, userId };
}

export async function updateProfile(db: Db, actor: Principal, userId: string, input: { name: string; adminLocale: "ar" | "en" }): Promise<AccountResult> {
  if (userId !== actor.userId && !(await canManage(db, actor, userId))) return { ok: false, error: "notAllowed" };
  const name = String(input.name ?? "").trim().slice(0, 120);
  if (name.length < 2) return { ok: false, error: "badName" };
  await db.update(s.user).set({ name, adminLocale: input.adminLocale === "en" ? "en" : "ar" }).where(eq(s.user.id, userId));
  await audit(db, { actorId: actor.userId, action: "user.updated", entityType: "user", entityId: userId, diff: { name, adminLocale: input.adminLocale } });
  return { ok: true, userId };
}

export async function setActive(db: Db, actor: Principal, userId: string, active: boolean, now = new Date()): Promise<AccountResult> {
  if (userId === actor.userId) return { ok: false, error: "cannotEditSelf" };
  if (!(await canManage(db, actor, userId))) return { ok: false, error: "notAllowed" };
  if (!active && (await loadPrincipal(db, userId))?.isOwner && (await activeOwners(db, userId)) === 0) return { ok: false, error: "lastOwner" };
  await db.update(s.user).set({ disabledAt: active ? null : now }).where(eq(s.user.id, userId));
  if (!active) await revokeAllSessions(db, userId, now);
  await audit(db, { actorId: actor.userId, action: active ? "user.reactivated" : "user.deactivated", entityType: "user", entityId: userId });
  return { ok: true, userId };
}

/** Admin-driven reset (no email): new one-time password shown once, sessions revoked, change forced. */
export async function resetPassword(db: Db, actor: Principal, userId: string, now = new Date()): Promise<AccountResult> {
  if (userId === actor.userId) return { ok: false, error: "cannotEditSelf" };
  if (!(await canManage(db, actor, userId))) return { ok: false, error: "notAllowed" };
  const temporaryPassword = generateTemporaryPassword();
  await db.update(s.user).set({ passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true, failedLogins: 0, lockedUntil: null }).where(eq(s.user.id, userId));
  await revokeAllSessions(db, userId, now);
  await audit(db, { actorId: actor.userId, action: "user.password_reset", entityType: "user", entityId: userId });
  return { ok: true, userId, temporaryPassword };
}
