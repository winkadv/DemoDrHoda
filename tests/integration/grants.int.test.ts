// Phase 7 (plan 10.1, 10.2): the app's database role can never delete or empty a table, and
// history tables are append-only, on EVERY table in the schema (new tables included).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "./helpers";

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t?.drop(); });

const APPEND_ONLY = ["audit_log", "booking_status_event", "booking_note", "phone_lead_status_event", "phone_lead_note"];

describe("app_rw grants", () => {
  it("has no DELETE or TRUNCATE on any table", async () => {
    const tables = (await t.query(t.migratorUrl, "SELECT tablename FROM pg_tables WHERE schemaname = 'public'")).rows.map((r) => r.tablename as string);
    expect(tables.length).toBeGreaterThan(40);
    for (const table of tables) {
      const { rows } = await t.query(t.migratorUrl, "SELECT has_table_privilege('app_rw', $1, 'DELETE') AS d, has_table_privilege('app_rw', $1, 'TRUNCATE') AS tr", [`public."${table}"`]);
      expect([table, rows[0].d, rows[0].tr]).toEqual([table, false, false]);
    }
  });
  it("cannot UPDATE append-only history tables", async () => {
    for (const table of APPEND_ONLY) {
      const { rows } = await t.query(t.migratorUrl, "SELECT has_table_privilege('app_rw', $1, 'UPDATE') AS u", [`public.${table}`]);
      expect([table, rows[0].u]).toEqual([table, false]);
    }
  });
  it("cannot create objects or change the schema", async () => {
    const { rows } = await t.query(t.migratorUrl, "SELECT has_schema_privilege('app_rw', 'public', 'CREATE') AS c");
    expect(rows[0].c).toBe(false);
    await expect(t.query(t.appUrl, "CREATE TABLE x (id int)")).rejects.toThrow(/permission denied/);
    await expect(t.query(t.appUrl, "ALTER TABLE booking_request ADD COLUMN x int")).rejects.toThrow(/must be owner|permission denied/);
    await expect(t.query(t.appUrl, "DROP TABLE booking_request")).rejects.toThrow(/must be owner|permission denied/);
  });
});
