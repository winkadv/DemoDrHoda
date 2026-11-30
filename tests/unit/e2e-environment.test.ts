import { describe, expect, it } from "vitest";
import { auditEnvironment } from "../e2e/support/environment";

const isolated = {
  E2E_DATABASE_URL: "postgres://app_user:local@localhost:5433/drhoda_e2e",
  E2E_BASE_URL: "http://localhost:3101",
};

describe("admin audit isolation", () => {
  it("refuses the ordinary development environment before discovering routes", () => {
    expect(() => auditEnvironment({ DATABASE_URL: "postgres://app_user:local@localhost:5433/drhoda" })).toThrow(/separate disposable/);
  });

  it.each([
    { E2E_DATABASE_URL: "postgres://app_user:local@localhost:5433/drhoda" },
    { E2E_DATABASE_URL: "postgres://app_user:local@db.example.com/drhoda_e2e" },
    { E2E_BASE_URL: "http://localhost:3100" },
    { E2E_BASE_URL: "http://127.0.0.1:3100" },
    { E2E_BASE_URL: "https://example.com" },
    { E2E_BASE_URL: "http://localhost:3101/admin" },
  ])("refuses unsafe targets: %j", (override) => {
    expect(() => auditEnvironment({ ...isolated, ...override })).toThrow();
  });

  it("accepts an explicitly configured disposable local instance", () => {
    expect(auditEnvironment(isolated)).toEqual({ databaseUrl: isolated.E2E_DATABASE_URL, baseUrl: isolated.E2E_BASE_URL });
  });
});
