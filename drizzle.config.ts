import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.MIGRATOR_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5433/drhoda" },
  strict: true,
  verbose: true,
});
