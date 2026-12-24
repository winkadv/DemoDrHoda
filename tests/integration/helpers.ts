import crypto from "node:crypto";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "@/server/db/schema";
// @ts-expect-error plain ESM script without types
import { migrate } from "../../scripts/migrate.mjs";

const ADMIN = process.env.TEST_DATABASE_ADMIN_URL ?? "postgres://postgres:postgres@localhost:5433/postgres";
const withDb = (url: string, name: string) => { const u = new URL(url); u.pathname = `/${name}`; return u.toString(); };
const asUser = (url: string, user: string, password: string) => { const u = new URL(url); u.username = user; u.password = password; return u.toString(); };

/**
 * A fresh, migrated database used only by this test run. It is created here and dropped by
 * `drop()`; no pre-existing database is ever touched.
 */
export async function createTestDb() {
  const name = `drhoda_test_${crypto.randomBytes(4).toString("hex")}`;
  const admin = new pg.Client({ connectionString: ADMIN });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  await admin.query(`DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_rw') THEN CREATE ROLE app_rw NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN CREATE ROLE app_user LOGIN PASSWORD 'app_user_local' IN ROLE app_rw; END IF;
  END $$;`);
  await admin.end();
  const migratorUrl = withDb(ADMIN, name);
  await migrate({ url: migratorUrl, dir: "drizzle", log: () => {} });
  const appUrl = asUser(migratorUrl, "app_user", "app_user_local");
  const pools: pg.Pool[] = [];
  const pool = (url: string) => { 
    const p = new pg.Pool({ connectionString: url, max: 4 });
    // drop() force-closes connections; an idle one that is still closing reports 57P01, which is expected.
    const ignoreDrop = (e: Error & { code?: string }) => { if (e.code !== "57P01") throw e; };
    p.on("error", ignoreDrop);
    p.on("connect", (c) => c.on("error", ignoreDrop));
    pools.push(p);
    return p;
  };
  return {
    name,
    migratorUrl,
    appUrl,
    appDb: () => drizzle(pool(appUrl), { schema }),
    ownerDb: () => drizzle(pool(migratorUrl), { schema }),
    query: async (url: string, text: string, params: unknown[] = []) => {
      const c = new pg.Client({ connectionString: url });
      await c.connect();
      try { return await c.query(text, params); } finally { await c.end(); }
    },
    async drop() {
      await Promise.all(pools.map((p) => p.end()));
      const a = new pg.Client({ connectionString: ADMIN });
      await a.connect();
      await a.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await a.end();
    },
  };
}
export type TestDb = Awaited<ReturnType<typeof createTestDb>>;
