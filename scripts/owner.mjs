// Owner account commands (plan 9.3, v0.8). Run ON THE SERVER only; they print a one-time password
// once. No email is involved.
//   npm run owner:create -- --username hoda --name "Dr. Hoda Hatem"
//   npm run owner:reset  -- --username hoda
// Uses DATABASE_URL (the app role: no DELETE). Refuses to create a second Owner.
import { randomInt, randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import pg from "pg";
import { hash } from "@node-rs/argon2";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { username: { type: "string" }, name: { type: "string" } } });
const command = positionals[0];
const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL is required"); process.exit(1); }
const username = String(values.username ?? "").trim().toLowerCase();
if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)) { console.error("--username must be 3 to 40 lower-case letters, digits, dots or dashes"); process.exit(1); }

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
const temporary = () => Array.from({ length: 20 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("").replace(/(.{5})(?=.)/g, "$1-");
const argon = (p) => hash(p, { memoryCost: 19_456, timeCost: 2, parallelism: 1 });

const db = new pg.Client({ connectionString: url });
await db.connect();
try {
  const ownerRole = (await db.query("SELECT id FROM role WHERE key = 'owner' AND archived_at IS NULL")).rows[0];
  if (!ownerRole) throw new Error("The owner role is missing: run the seed first.");
  const activeOwners = async () => (await db.query(
    `SELECT DISTINCT u.id FROM user_role ur JOIN "user" u ON u.id = ur.user_id WHERE ur.role_id = $1 AND ur.archived_at IS NULL AND u.disabled_at IS NULL`, [ownerRole.id])).rows;

  if (command === "create") {
    if ((await activeOwners()).length) throw new Error("An active Owner already exists. Use the dashboard to create staff accounts, or owner:reset.");
    const name = String(values.name ?? "").trim() || username;
    if ((await db.query(`SELECT 1 FROM "user" WHERE username = $1`, [username])).rows.length) throw new Error("This username is already used.");
    const password = temporary();
    const id = randomUUID();
    await db.query("BEGIN");
    await db.query(`INSERT INTO "user" (id, name, username, password_hash, must_change_password, admin_locale) VALUES ($1, $2, $3, $4, true, 'ar')`, [id, name, username, await argon(password)]);
    await db.query("INSERT INTO user_role (id, user_id, role_id, granted_by) VALUES ($1, $2, $3, 'owner:create')", [randomUUID(), id, ownerRole.id]);
    await db.query("INSERT INTO audit_log (id, actor_id, action, entity_type, entity_id) VALUES ($1, NULL, 'owner.created', 'user', $2)", [randomUUID(), id]);
    await db.query("COMMIT");
    console.log(`Owner "${username}" created.\nOne-time password (shown once; must be changed at the first sign-in at /admin/sign-in):\n\n  ${password}\n`);
  } else if (command === "reset") {
    const user = (await db.query(`SELECT u.id FROM "user" u JOIN user_role ur ON ur.user_id = u.id WHERE u.username = $1 AND ur.role_id = $2 AND ur.archived_at IS NULL`, [username, ownerRole.id])).rows[0];
    if (!user) throw new Error("No Owner account with this username.");
    const password = temporary();
    await db.query("BEGIN");
    await db.query(`UPDATE "user" SET password_hash = $2, must_change_password = true, failed_logins = 0, locked_until = NULL, disabled_at = NULL WHERE id = $1`, [user.id, await argon(password)]);
    await db.query("UPDATE admin_session SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL", [user.id]);
    await db.query("INSERT INTO audit_log (id, actor_id, action, entity_type, entity_id) VALUES ($1, NULL, 'owner.password_reset', 'user', $2)", [randomUUID(), user.id]);
    await db.query("COMMIT");
    console.log(`Owner "${username}" reset; all sessions signed out.\nOne-time password (shown once):\n\n  ${password}\n`);
  } else {
    throw new Error("Usage: owner.mjs create|reset --username <name> [--name <display name>]");
  }
} catch (e) {
  await db.query("ROLLBACK").catch(() => {});
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await db.end();
}

