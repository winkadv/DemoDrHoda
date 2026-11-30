// Phase 6a: staff accounts, sign-in, sessions, roles and anti-escalation against real Postgres.
import { execFileSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, isNull } from "drizzle-orm";
import * as s from "@/server/db/schema";
import { seed } from "../../scripts/seed/seed";
import { changePassword, createAccount, LOCKOUT, resetPassword, resolveSession, revokeSession, setAccess, setActive, signIn, SESSION_IDLE_MS, SESSION_ABSOLUTE_MS } from "@/server/auth/accounts";
import { createRole, updateRole } from "@/server/auth/roles";
import { can, clinicsFor, loadPrincipal, type Principal } from "@/server/rbac/principal";
import { RateLimiter } from "@/server/rate-limit";
import { createTestDb, type TestDb } from "./helpers";

let t: TestDb;
let db: ReturnType<TestDb["appDb"]>;
let owner: Principal;
let roles: Record<string, string>;
let clinics: Record<string, string>;
const ctx = (over: Partial<Parameters<typeof signIn>[2]> = {}) => ({ ipHash: "ip-1", limiter: new RateLimiter(), ...over });
const ownerCli = (...args: string[]) => execFileSync(process.execPath, ["scripts/owner.mjs", ...args], { env: { ...process.env, DATABASE_URL: t.appUrl }, encoding: "utf8" });
const tempFrom = (out: string) => out.match(/\b([A-Za-z2-9]{5}(?:-[A-Za-z2-9]{5}){3})\b/)![1]!;

beforeAll(async () => {
  t = await createTestDb();
  db = t.appDb();
  await seed(db, { log: () => {} });
  roles = Object.fromEntries((await db.select().from(s.role)).map((r) => [r.key, r.id]));
  clinics = Object.fromEntries((await db.select().from(s.clinic)).map((c) => [c.key, c.id]));
});
afterAll(async () => { await t?.drop(); });

describe("owner commands (no email)", () => {
  it("owner:create prints a one-time password once, stores only a hash, and refuses a second Owner", async () => {
    const out = ownerCli("create", "--username", "hoda", "--name", "Dr. Hoda");
    const temp = tempFrom(out);
    const [u] = await db.select().from(s.user).where(eq(s.user.username, "hoda"));
    expect(u!.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(u!.passwordHash).not.toContain(temp);
    expect(u!.mustChangePassword).toBe(true);
    expect(() => ownerCli("create", "--username", "second")).toThrow();
    // First sign-in: allowed only to change the password.
    const res = await signIn(db, { username: "HODA ", password: temp }, ctx());
    expect(res.ok && res.mustChangePassword).toBe(true);
    const p0 = await loadPrincipal(db, u!.id);
    expect(p0!.isOwner).toBe(true);
    expect(can(p0, "dashboard.view")).toBe(false); // still pending a password change
    expect(await changePassword(db, u!.id, { current: temp, next: "short", confirm: "short" })).toEqual({ ok: false, error: "tooShort" });
    expect(await changePassword(db, u!.id, { current: temp, next: temp, confirm: temp })).toEqual({ ok: false, error: "sameAsOld" });
    expect(await changePassword(db, u!.id, { current: temp, next: "a calm owner in tanta", confirm: "a calm owner in tanta" })).toEqual({ ok: true });
    owner = (await loadPrincipal(db, u!.id))!;
    expect(can(owner, "role.edit")).toBe(true);
    expect(can(owner, "booking.view_pii", clinics.cairo)).toBe(true);
  });

  it("owner:reset gives a new one-time password and signs the Owner out", async () => {
    const before = await signIn(db, { username: "hoda", password: "a calm owner in tanta" }, ctx());
    expect(before.ok).toBe(true);
    const temp = tempFrom(ownerCli("reset", "--username", "hoda"));
    expect(await resolveSession(db, before.ok ? before.token : "")).toBeNull();
    const again = await signIn(db, { username: "hoda", password: temp }, ctx());
    expect(again.ok && again.mustChangePassword).toBe(true);
    await changePassword(db, owner.userId, { current: temp, next: "a calm owner in tanta 2", confirm: "a calm owner in tanta 2" });
  });
});

describe("staff accounts", () => {
  it("a new account has no access until roles are given; temporary password shown once, hash stored", async () => {
    const res = await createAccount(db, owner, { name: "Sara", username: "sara", adminLocale: "ar", roles: [], grants: [] });
    expect(res.ok && res.temporaryPassword).toMatch(/^[A-Za-z2-9-]{23}$/);
    const p = await loadPrincipal(db, res.ok ? res.userId : "");
    expect(p!.grants).toEqual({});
    expect(p!.mustChangePassword).toBe(true);
  });

  it("clinic staff for Tanta sees only Tanta bookings and never leads", async () => {
    const res = await createAccount(db, owner, { name: "Mona", username: "mona.tanta", adminLocale: "ar", roles: [{ roleId: roles.clinic_staff!, clinicId: clinics.tanta! }], grants: [] });
    const temp = res.ok ? res.temporaryPassword! : "";
    const id = res.ok ? res.userId : "";
    await changePassword(db, id, { current: temp, next: "tanta front desk 2026", confirm: "tanta front desk 2026" });
    const p = (await loadPrincipal(db, id))!;
    expect(can(p, "booking.view", clinics.tanta)).toBe(true);
    expect(can(p, "booking.view", clinics.cairo)).toBe(false);
    expect(clinicsFor(p, "booking.view")).toEqual([clinics.tanta]);
    expect(can(p, "lead.view")).toBe(false);
    expect(can(p, "user.view")).toBe(false);
  });

  it("username rules and uniqueness", async () => {
    expect(await createAccount(db, owner, { name: "X", username: "A B", adminLocale: "ar", roles: [], grants: [] })).toMatchObject({ ok: false, error: "badUsername" });
    expect(await createAccount(db, owner, { name: "X2", username: "sara", adminLocale: "ar", roles: [], grants: [] })).toMatchObject({ ok: false, error: "usernameTaken" });
  });
});

describe("sign-in protection and sessions", () => {
  it("same answer for unknown users and wrong passwords; lockout after 5 failures", async () => {
    expect(await signIn(db, { username: "nobody", password: "x" }, ctx())).toEqual({ ok: false, error: "invalid" });
    const limiter = new RateLimiter();
    for (let i = 1; i < LOCKOUT.failures; i++) expect(await signIn(db, { username: "mona.tanta", password: "wrong" }, ctx({ limiter }))).toEqual({ ok: false, error: "invalid" });
    expect(await signIn(db, { username: "mona.tanta", password: "wrong" }, ctx({ limiter }))).toEqual({ ok: false, error: "locked" });
    // Even the right password is refused while locked.
    expect(await signIn(db, { username: "mona.tanta", password: "tanta front desk 2026" }, ctx({ limiter }))).toEqual({ ok: false, error: "locked" });
    // 15 minutes later it works again.
    const later = new Date(Date.now() + (LOCKOUT.minutes * 60 + 1) * 1000);
    expect((await signIn(db, { username: "mona.tanta", password: "tanta front desk 2026" }, ctx({ now: later }))).ok).toBe(true);
  });

  it("policy: 24 hours of inactivity, 7 days at most (v0.8.1)", () => {
    expect(SESSION_IDLE_MS).toBe(24 * 3_600_000);
    expect(SESSION_ABSOLUTE_MS).toBe(7 * 24 * 3_600_000);
    expect(SESSION_ABSOLUTE_MS).toBeGreaterThanOrEqual(SESSION_IDLE_MS);
  });

  it("a session survives a quiet hour and ends after 24 hours without activity", async () => {
    const t0 = new Date(Date.now() + 60 * 60_000);
    const res = await signIn(db, { username: "hoda", password: "a calm owner in tanta 2" }, ctx({ now: t0 }));
    const token = res.ok ? res.token : "";
    const at = (ms: number) => new Date(t0.getTime() + ms);
    expect(await resolveSession(db, token, at(2 * 3_600_000))).not.toBeNull(); // 2 hours idle: still signed in
    // Idle more than 24 hours after the last activity (2 h): signed out.
    expect(await resolveSession(db, token, at(2 * 3_600_000 + SESSION_IDLE_MS + 1000))).toBeNull();
    const [row] = await db.select().from(s.adminSession).where(isNull(s.adminSession.revokedAt));
    expect(row!.id).not.toBe(token); // only the hash is stored
  });

  it("dashboard activity slides the inactivity window; the 7-day limit still applies", async () => {
    const t0 = new Date(Date.now() + 2 * 3_600_000);
    const res = await signIn(db, { username: "hoda", password: "a calm owner in tanta 2" }, ctx({ now: t0 }));
    const token = res.ok ? res.token : "";
    const day = 24 * 3_600_000;
    // Used every 20 hours: each visit refreshes the 24-hour window, well past one day.
    for (let i = 1; i <= 8; i++) expect(await resolveSession(db, token, new Date(t0.getTime() + i * 20 * 3_600_000)), `visit ${i}`).not.toBeNull();
    const [row] = await db.select().from(s.adminSession).where(eq(s.adminSession.id, (await db.select().from(s.adminSession).where(isNull(s.adminSession.revokedAt))).find((r) => r.createdAt.getTime() === t0.getTime())!.id));
    expect(row!.lastSeenAt.getTime()).toBe(t0.getTime() + 8 * 20 * 3_600_000);
    expect(row!.expiresAt.getTime()).toBe(t0.getTime() + 7 * day); // never extended
    // Day 7 plus one second: signed out even though it was used a few hours ago.
    expect(await resolveSession(db, token, new Date(t0.getTime() + 7 * day - 3_600_000))).not.toBeNull();
    expect(await resolveSession(db, token, new Date(t0.getTime() + 7 * day + 1000))).toBeNull();
  });

  it("sessions can be revoked at once", async () => {
    const res = await signIn(db, { username: "hoda", password: "a calm owner in tanta 2" }, ctx());
    const token = res.ok ? res.token : "";
    expect(await resolveSession(db, token)).not.toBeNull();
    await revokeSession(db, token);
    expect(await resolveSession(db, token)).toBeNull();
  });

  it("deactivation and password reset sign the person out immediately", async () => {
    const [mona] = await db.select().from(s.user).where(eq(s.user.username, "mona.tanta"));
    const s1 = await signIn(db, { username: "mona.tanta", password: "tanta front desk 2026" }, ctx({ now: new Date(Date.now() + 16 * 60_000) }));
    expect(s1.ok).toBe(true);
    await setActive(db, owner, mona!.id, false);
    expect(await resolveSession(db, s1.ok ? s1.token : "")).toBeNull();
    expect(await signIn(db, { username: "mona.tanta", password: "tanta front desk 2026" }, ctx())).toEqual({ ok: false, error: "invalid" });
    await setActive(db, owner, mona!.id, true);
    const reset = await resetPassword(db, owner, mona!.id);
    expect(reset.ok && reset.temporaryPassword).toBeTruthy();
    expect((await loadPrincipal(db, mona!.id))!.mustChangePassword).toBe(true);
  });
});

describe("anti-escalation and roles", () => {
  it("a non-owner admin cannot grant what they lack, all-clinic scope, or user management", async () => {
    const res = await createAccount(db, owner, { name: "Tanta admin", username: "tanta.admin", adminLocale: "ar", roles: [], grants: [
      { permission: "user.view", clinicId: null }, { permission: "user.create", clinicId: null }, { permission: "user.edit", clinicId: null },
      { permission: "booking.view", clinicId: clinics.tanta! }, { permission: "lead.view", clinicId: null },
    ] });
    const id = res.ok ? res.userId : "";
    await db.update(s.user).set({ mustChangePassword: false }).where(eq(s.user.id, id));
    const admin = (await loadPrincipal(db, id))!;
    expect(await createAccount(db, admin, { name: "Ali", username: "aaa", adminLocale: "ar", roles: [], grants: [{ permission: "booking.view", clinicId: clinics.cairo! }] })).toMatchObject({ error: "notAllowedToGrant" });
    expect(await createAccount(db, admin, { name: "Ali", username: "aab", adminLocale: "ar", roles: [], grants: [{ permission: "booking.view", clinicId: null }] })).toMatchObject({ error: "notAllowedToGrant" });
    expect(await createAccount(db, admin, { name: "Ali", username: "aac", adminLocale: "ar", roles: [], grants: [{ permission: "user.create", clinicId: null }] })).toMatchObject({ error: "notAllowedToGrant" });
    expect(await createAccount(db, admin, { name: "Ali", username: "aad", adminLocale: "ar", roles: [{ roleId: roles.owner!, clinicId: null }], grants: [] })).toMatchObject({ error: "notAllowedToGrant" });
    expect((await createAccount(db, admin, { name: "Ali", username: "aae", adminLocale: "ar", roles: [], grants: [{ permission: "booking.view", clinicId: clinics.tanta! }, { permission: "lead.view", clinicId: null }] })).ok).toBe(true);
    // It cannot manage the Owner.
    expect(await setActive(db, admin, owner.userId, false)).toMatchObject({ error: "notAllowed" });
  });

  it("there is always an active Owner", async () => {
    expect(await setAccess(db, owner, owner.userId, { roles: [], grants: [] })).toMatchObject({ error: "lastOwner" });
  });

  it("changing a role archives removed permissions (no DELETE) and signs its members out", async () => {
    const created = await createRole(db, owner, { key: "reception", nameEn: "Reception", nameAr: "الاستقبال", permissions: ["dashboard.view", "booking.view", "booking.edit"] });
    const roleId = created.ok ? created.roleId : "";
    const acc = await createAccount(db, owner, { name: "Rana", username: "rana", adminLocale: "ar", roles: [{ roleId, clinicId: clinics.zagazig! }], grants: [] });
    const id = acc.ok ? acc.userId : "";
    await changePassword(db, id, { current: acc.ok ? acc.temporaryPassword! : "", next: "zagazig reception desk", confirm: "zagazig reception desk" });
    const sess = await signIn(db, { username: "rana", password: "zagazig reception desk" }, ctx());
    expect(can(await loadPrincipal(db, id), "booking.edit", clinics.zagazig)).toBe(true);
    await updateRole(db, owner, roleId, { nameEn: "Reception", nameAr: "الاستقبال", permissions: ["dashboard.view", "booking.view"] });
    expect(can(await loadPrincipal(db, id), "booking.edit", clinics.zagazig)).toBe(false);
    const archived = await db.select().from(s.rolePermission).where(and(eq(s.rolePermission.roleId, roleId), eq(s.rolePermission.permissionKey, "booking.edit")));
    expect(archived[0]!.archivedAt).not.toBeNull();
    expect(await resolveSession(db, sess.ok ? sess.token : "")).toBeNull();
    expect(await updateRole(db, owner, roles.owner!, { nameEn: "x", nameAr: "y", permissions: [] })).toMatchObject({ error: "system" });
  });

  it("every account change is in the audit log, and the app role cannot delete accounts or sessions", async () => {
    const actions = (await db.select().from(s.auditLog)).map((a) => a.action);
    for (const a of ["owner.created", "owner.password_reset", "user.created", "auth.signed_in", "auth.locked", "user.deactivated", "user.password_reset", "role.created", "role.updated"]) expect(actions).toContain(a);
    await expect(t.query(t.appUrl, `DELETE FROM "user"`)).rejects.toThrow(/permission denied/);
    await expect(t.query(t.appUrl, "DELETE FROM admin_session")).rejects.toThrow(/permission denied/);
    await expect(t.query(t.appUrl, "DELETE FROM role_permission")).rejects.toThrow(/permission denied/);
  });
});
