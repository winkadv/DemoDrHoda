/**
 * Seed CLI. Insert-only: never updates or deletes (plan 7.5). Running it against a database with
 * real data is an approval gate (plan 15.4): run with --report first.
 * Usage: DATABASE_URL=... S3_ENDPOINT=... npx tsx scripts/seed/index.ts [--report] [--no-media] [--samples]
 * --samples also adds the placeholder reviews and articles (development and CI only, never production).
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../../src/server/db/schema";
import { createStorage, storageFromEnv } from "../../src/server/media/storage";
import { seed } from "./seed";

const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL is required"); process.exit(1); }
const report = process.argv.includes("--report");
const storage = process.argv.includes("--no-media") ? null : createStorage(storageFromEnv());

const pool = new Pool({ connectionString: url });
try {
  const { inserted } = await seed(drizzle(pool, { schema }), { report, storage, samples: process.argv.includes("--samples") });
  const total = Object.values(inserted).reduce((a, b) => a + b, 0);
  console.log(report ? `\nReport: ${total} rows would be inserted.` : `\nInserted ${total} rows.`, inserted);
} finally {
  await pool.end();
}
