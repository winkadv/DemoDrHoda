import fs from "node:fs";
import path from "node:path";
import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";

const MANUAL = /^--\s*manual-apply\b/m;

/** Bundled migrations that run automatically; held "manual-apply" ones are not expected (v0.7, v0.8). */
function expectedMigrations(dir: string) {
  const journal = JSON.parse(fs.readFileSync(path.join(dir, "meta", "_journal.json"), "utf8")) as { entries: { tag: string; when: number }[] };
  const allowed = (process.env.MIGRATE_ALLOW ?? "").split(",").map((x) => x.trim());
  return journal.entries.filter((e) => !(MANUAL.test(fs.readFileSync(path.join(dir, `${e.tag}.sql`), "utf8")) && !allowed.includes(e.tag)));
}

/** Readiness (plan 8.4): DB reachable and migrations at the version bundled with this image. */
export async function GET() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  try {
    const expected = expectedMigrations(path.join(process.cwd(), "drizzle"));
    const rows = await db().execute(sql`select created_at from drizzle.__drizzle_migrations`);
    const applied = new Set(rows.rows.map((r) => Number((r as { created_at: unknown }).created_at)));
    const missing = expected.filter((e) => !applied.has(e.when)).map((e) => e.tag);
    const migrationsOk = missing.length === 0;
    const body = { db: "ok", migration: expected.at(-1)?.tag, migrationsOk, ...(missing.length ? { missing } : {}) };
    return Response.json(body, { status: migrationsOk ? 200 : 503, headers });
  } catch {
    return Response.json({ db: "error" }, { status: 503, headers });
  }
}
