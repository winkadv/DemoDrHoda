import { boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { archive, id, localized, timestamps } from "./common";
import { clinic } from "./clinics";

export const adminLocaleEnum = pgEnum("admin_locale", ["ar", "en"]);

/**
 * Users. Core columns follow Better Auth's user model (Phase 6 adds session/account tables).
 * Users are disabled, never deleted (plan 10.1).
 */
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** Sign-in name (v0.8). Stored lower-case. */
  username: text("username").unique(),
  /** Optional, never used for delivery (no email, v0.6). */
  email: text("email").unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  adminLocale: adminLocaleEnum("admin_locale").notNull().default("ar"),
  /** Unused since v0.8 (no 2FA). Kept: dropping a column needs owner approval. */
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  /** Argon2id hash (plan 10.2). Temporary passwords are stored the same way. */
  passwordHash: text("password_hash"),
  /** Set for new accounts and after a reset: the next sign-in only allows choosing a new password. */
  mustChangePassword: boolean("must_change_password").notNull().default(true),
  passwordChangedAt: timestamp("password_changed_at", { withTimezone: true }),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  createdBy: text("created_by"),
  disabledAt: timestamp("disabled_at", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  ...timestamps,
});

/**
 * Admin sessions (v0.8): only the SHA-256 of the random token is stored. Expired or revoked rows
 * stay (no cleanup jobs, plan 10.1); they simply stop working.
 */
export const adminSession = pgTable(
  "admin_session",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    ipHash: text("ip_hash"),
    userAgent: text("user_agent"),
  },
  (t) => [index("admin_session_user_idx").on(t.userId)],
);

/** Roles are named permission sets editable by the Owner (plan 9.3). */
export const role = pgTable("role", {
  id: id(),
  key: text("key").notNull().unique(),
  name: localized("name").notNull(),
  description: localized("description"),
  isSystem: boolean("is_system").notNull().default(false),
  ...timestamps,
  ...archive,
});

/** Read-only mirror of the permission catalog in code (src/server/rbac/permissions.ts). */
export const permission = pgTable("permission", {
  key: text("key").primaryKey(),
  clinicScoped: boolean("clinic_scoped").notNull(),
});

export const rolePermission = pgTable(
  "role_permission",
  {
    roleId: uuid("role_id").notNull().references(() => role.id),
    permissionKey: text("permission_key").notNull().references(() => permission.key),
    /** v0.8: removing a permission from a role archives the pair (the app role cannot DELETE). */
    ...archive,
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionKey] })],
);

/** clinic_id NULL = all clinics (only the Owner can grant that); set = that clinic only. */
export const userRole = pgTable(
  "user_role",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => user.id),
    roleId: uuid("role_id").notNull().references(() => role.id),
    clinicId: uuid("clinic_id").references(() => clinic.id),
    grantedBy: text("granted_by"),
    ...timestamps,
    ...archive,
  },
  (t) => [
    index("user_role_user_idx").on(t.userId),
    index("user_role_clinic_idx").on(t.clinicId),
    uniqueIndex("user_role_unique").on(t.userId, t.roleId, sql`coalesce(${t.clinicId}, '00000000-0000-0000-0000-000000000000'::uuid)`),
  ],
);

/** Direct grants to one user (v0.8), on top of their roles. clinic_id NULL = all clinics. */
export const userPermission = pgTable(
  "user_permission",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => user.id),
    permissionKey: text("permission_key").notNull().references(() => permission.key),
    clinicId: uuid("clinic_id").references(() => clinic.id),
    grantedBy: text("granted_by"),
    ...timestamps,
    ...archive,
  },
  (t) => [
    index("user_permission_user_idx").on(t.userId),
    uniqueIndex("user_permission_unique").on(t.userId, t.permissionKey, sql`coalesce(${t.clinicId}, '00000000-0000-0000-0000-000000000000'::uuid)`),
  ],
);

/** Append-only (trigger + grants, migration 0001). PII is redacted before writing. */
export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    locale: text("locale"),
    diff: jsonb("diff"),
    ipHash: text("ip_hash"),
    userAgent: text("user_agent"),
    requestId: text("request_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_entity_idx").on(t.entityType, t.entityId, t.createdAt.desc()),
    index("audit_actor_idx").on(t.actorId, t.createdAt.desc()),
    index("audit_created_brin").using("brin", t.createdAt),
  ],
);
