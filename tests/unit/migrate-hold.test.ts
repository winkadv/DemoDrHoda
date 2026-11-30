import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without types
import { expectedEntries, MANUAL_MARKER } from "../../scripts/migrate.mjs";

const tags = (env: Record<string, string>) => (expectedEntries("drizzle", env) as { tag: string }[]).map((e) => e.tag);

describe("manual-apply migrations (v0.7 hold, v0.8 per-migration tracking)", () => {
  it("the drop migration carries the approval and manual-apply markers and no CASCADE", () => {
    const sql = readFileSync("drizzle/0005_drop_newsletter_subscriber.sql", "utf8");
    expect(MANUAL_MARKER.test(sql)).toBe(true);
    expect(sql).toMatch(/^-- approved-destructive: /m);
    expect(sql.replace(/--.*$/gm, "")).not.toMatch(/CASCADE/);
  });
  it("without MIGRATE_ALLOW every migration except the held one is expected (later ones still run)", () => {
    const list = tags({});
    expect(list).not.toContain("0005_drop_newsletter_subscriber");
    expect(list).toContain("0006_staff_accounts");
  });
  it("MIGRATE_ALLOW releases the held migration", () => {
    expect(tags({ MIGRATE_ALLOW: "0005_drop_newsletter_subscriber" })).toContain("0005_drop_newsletter_subscriber");
  });
});
