import { defineConfig, devices } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { auditEnvironment } from "./tests/e2e/support/environment";

// DATABASE_URL (and the rest of the local settings) for the setup and the route discovery.
try { process.loadEnvFile(".env"); } catch { /* no .env: DATABASE_URL must come from the environment */ }
const audit = auditEnvironment(process.env);
process.env.DATABASE_URL = audit.databaseUrl;
// Setup changes only the disposable database. A fresh password makes authentication fail if
// E2E_BASE_URL accidentally points at a server using a different database.
process.env.E2E_RUN_PASSWORD ??= randomBytes(32).toString("hex");

/**
 * LOCAL E2E AUDIT of the admin dashboard. It edits and archives real rows, so it refuses any
 * development database. See docs/E2E.md for the separate instance setup.
 * Findings: tests/e2e/.results/findings.json
 */
export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "tests/e2e/.results/artifacts",
  // One shared database: specs run in file order, one at a time.
  fullyParallel: false,
  workers: 1,
  timeout: 10 * 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { outputFolder: "tests/e2e/.results/report", open: "never" }]],
  use: {
    baseURL: audit.baseUrl,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: 60_000,
  },
  projects: [
    { name: "setup", testMatch: /global\.setup\.ts/ },
    {
      name: "admin",
      testMatch: /admin\/.*\.spec\.ts/,
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, storageState: "tests/e2e/.auth/owner.json" },
    },
  ],
});
