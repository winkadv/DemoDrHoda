// v0.6.1: the owner-approved drop of newsletter_subscriber, exercised only in a throwaway database.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without types
import { migrate } from "../../scripts/migrate.mjs";
import { createTestDb, type TestDb } from "./helpers";

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t?.drop(); });

const exists = async (sql: string) => (await t.query(t.migratorUrl, sql)).rows[0].n > 0;
const tableExists = () => exists("SELECT count(*)::int AS n FROM pg_tables WHERE tablename = 'newsletter_subscriber'");
const typeExists = () => exists("SELECT count(*)::int AS n FROM pg_type WHERE typname = 'newsletter_status'");

describe("0005_drop_newsletter_subscriber", () => {
  it("is held by a normal migration run while later migrations still apply", async () => {
    const r = await migrate({ url: t.migratorUrl, dir: "drizzle", log: () => {}, env: {} });
    expect(r.held).toEqual(["0005_drop_newsletter_subscriber"]);
    expect(await tableExists()).toBe(true);
    expect(await exists("SELECT count(*)::int AS n FROM pg_tables WHERE tablename = 'admin_session'")).toBe(true);
  });
  it("applies only when MIGRATE_ALLOW names it, and drops the table and its type", async () => {
    const r = await migrate({ url: t.migratorUrl, dir: "drizzle", log: () => {}, env: { MIGRATE_ALLOW: "0005_drop_newsletter_subscriber" } });
    expect(r.applied).toEqual(["0005_drop_newsletter_subscriber"]);
    expect(await tableExists()).toBe(false);
    expect(await typeExists()).toBe(false);
    // Everything else is untouched.
    expect(await exists("SELECT count(*)::int AS n FROM pg_tables WHERE tablename = 'phone_lead'")).toBe(true);
  });
});
