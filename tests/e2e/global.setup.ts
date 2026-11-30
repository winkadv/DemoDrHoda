/**
 * Creates the e2e Owner account (once, reused) and signs it in, saving the session for the specs.
 * Requires a separate local E2E database and server: the audit edits and archives real rows.
 */
import { test as setup, expect } from "@playwright/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { mkdirSync, rmSync } from "node:fs";
import { Pool } from "pg";
import * as s from "../../src/server/db/schema";
import { hashPassword } from "../../src/server/auth/password";
import { E2E_PASSWORD, E2E_USER, RESULTS } from "./support/audit";
import { auditEnvironment } from "./support/environment";

setup("e2e owner account and session", async ({ page }) => {
  const { databaseUrl: url } = auditEnvironment(process.env);
  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool, { schema: s });
  try {
    const [existing] = await db.select().from(s.user).where(eq(s.user.username, E2E_USER));
    if (!existing) {
      const id = crypto.randomUUID();
      await db.insert(s.user).values({ id, name: "E2E Owner", username: E2E_USER, passwordHash: await hashPassword(E2E_PASSWORD), mustChangePassword: false, adminLocale: "en", createdBy: "e2e" });
      const [owner] = await db.select().from(s.role).where(eq(s.role.key, "owner"));
      await db.insert(s.userRole).values({ userId: id, roleId: owner!.id, clinicId: null, grantedBy: "e2e" });
    } else {
      // A previous run may have locked or changed it; put it back to a known state.
      await db.update(s.user).set({ passwordHash: await hashPassword(E2E_PASSWORD), mustChangePassword: false, failedLogins: 0, lockedUntil: null, disabledAt: null, adminLocale: "en" }).where(eq(s.user.id, existing.id));
    }
  } finally {
    await pool.end();
  }

  // Fresh findings for this run (Playwright's own output folder lives alongside and is left alone).
  // E2E_KEEP=1 keeps the findings of earlier chunks when the suite is run spec by spec.
  if (!process.env.E2E_KEEP) {
    rmSync(`${RESULTS}/findings.jsonl`, { force: true });
    rmSync(`${RESULTS}/screens`, { recursive: true, force: true });
  }
  mkdirSync(`${RESULTS}/screens`, { recursive: true });
  mkdirSync("tests/e2e/.auth", { recursive: true });

  await page.goto("/admin/sign-in");
  await page.fill("input[name=username]", E2E_USER);
  await page.fill("input[name=password]", E2E_PASSWORD);
  await Promise.all([page.waitForURL(/\/admin(\?.*)?$/), page.click("button[type=submit]")]);
  await expect(page).toHaveURL(/\/admin/);
  await page.context().storageState({ path: "tests/e2e/.auth/owner.json" });
});
