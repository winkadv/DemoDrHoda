import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * App database connection. Uses DATABASE_URL, whose role (app_rw) cannot DELETE or TRUNCATE
 * (plan 10.1). One pool per process, reused across hot reloads in development.
 */
const globalForDb = globalThis as unknown as { pgPool?: Pool };

function pool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  globalForDb.pgPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 10, idleTimeoutMillis: 30_000 });
  return globalForDb.pgPool;
}

export const db = () => drizzle(pool(), { schema });
export type Db = ReturnType<typeof db>;
