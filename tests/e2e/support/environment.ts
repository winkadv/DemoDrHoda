/** The admin audit edits and archives content. It must use a disposable local instance. */
export function auditEnvironment(env: Record<string, string | undefined>) {
  const databaseUrl = env.E2E_DATABASE_URL;
  const baseUrl = env.E2E_BASE_URL;
  if (!databaseUrl || !baseUrl) {
    throw new Error("Admin E2E tests require E2E_DATABASE_URL and E2E_BASE_URL for a separate disposable instance; the development site cannot be used.");
  }
  const database = new URL(databaseUrl);
  const base = new URL(baseUrl);
  const local = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
  if (!["postgres:", "postgresql:"].includes(database.protocol) || !local(database.hostname) || !/^\/[a-z0-9_]+_e2e$/.test(database.pathname)) {
    throw new Error("E2E_DATABASE_URL must point to a local disposable database whose name ends in _e2e.");
  }
  if (base.protocol !== "http:" || !local(base.hostname) || base.port === "3100" || !base.port || base.pathname !== "/" || base.search || base.hash || base.username || base.password) {
    throw new Error("E2E_BASE_URL must be a separate local HTTP origin with an explicit port other than the development port 3100.");
  }
  return { databaseUrl, baseUrl: base.origin };
}
