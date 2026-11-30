// Applies pending migrations under a Postgres advisory lock (plan 7.6, 8.2).
// Compatible with drizzle-kit's journal and its drizzle.__drizzle_migrations table.
// Depends only on `pg`, which the standalone Next.js output already contains.
// Usage: MIGRATOR_DATABASE_URL=... node scripts/migrate.mjs [drizzle]
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const LOCK_KEY = 72_816_042; // arbitrary constant shared by every container

/**
 * Migrations marked "-- manual-apply" are never applied automatically (owner decision v0.7): they
 * are skipped, and stay pending, until MIGRATE_ALLOW lists their tag, for example
 * MIGRATE_ALLOW=0005_drop_newsletter_subscriber. Later migrations still run (v0.8): each migration
 * is tracked by its own journal timestamp, so a held one can be applied afterwards. Only a held
 * migration's own changes wait; a later migration must never depend on a held one.
 */
export const MANUAL_MARKER = /^--\s*manual-apply\b/m;
export const allowedManual = (env = process.env) => (env.MIGRATE_ALLOW ?? "").split(",").map((s) => s.trim()).filter(Boolean);

/** Journal entries that must be applied automatically (what /api/ready expects): all but held ones. */
export function expectedEntries(dir = "drizzle", env = process.env) {
  const journal = JSON.parse(fs.readFileSync(path.join(dir, "meta", "_journal.json"), "utf8"));
  return journal.entries.filter((e) => !(MANUAL_MARKER.test(fs.readFileSync(path.join(dir, `${e.tag}.sql`), "utf8")) && !allowedManual(env).includes(e.tag)));
}

export async function migrate({ url, dir = "drizzle", log = console.log, env = process.env }) {
  const journal = JSON.parse(fs.readFileSync(path.join(dir, "meta", "_journal.json"), "utf8"));
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    await client.query("CREATE SCHEMA IF NOT EXISTS drizzle");
    await client.query("CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint)");
    // Each migration is identified by its journal timestamp (drizzle's created_at column).
    const { rows } = await client.query("SELECT created_at FROM drizzle.__drizzle_migrations");
    const done = new Set(rows.map((r) => Number(r.created_at)));
    const pending = journal.entries.filter((e) => !done.has(e.when));
    const applied = [];
    const held = [];
    for (const entry of pending) {
      const sqlText = fs.readFileSync(path.join(dir, `${entry.tag}.sql`), "utf8");
      if (MANUAL_MARKER.test(sqlText) && !allowedManual(env).includes(entry.tag)) {
        held.push(entry.tag);
        log(`held ${entry.tag}: marked manual-apply; set MIGRATE_ALLOW=${entry.tag} to apply it`);
        continue;
      }
      const hash = crypto.createHash("sha256").update(sqlText).digest("hex");
      await client.query("BEGIN");
      try {
        for (const stmt of sqlText.split("--> statement-breakpoint")) if (stmt.trim()) await client.query(stmt);
        await client.query("INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ($1, $2)", [hash, entry.when]);
        await client.query("COMMIT");
        log(`migrated ${entry.tag}`);
        applied.push(entry.tag);
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`Migration ${entry.tag} failed: ${e.message}`);
      }
    }
    if (!applied.length && !held.length) log("migrations: up to date");
    return { applied, held, latest: journal.entries.at(-1)?.tag };
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => {});
    await client.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const url = process.env.MIGRATOR_DATABASE_URL;
  if (!url) { console.error("MIGRATOR_DATABASE_URL is required"); process.exit(1); }
  migrate({ url, dir: process.argv[2] || "drizzle" }).catch((e) => { console.error(e.message); process.exit(1); });
}
