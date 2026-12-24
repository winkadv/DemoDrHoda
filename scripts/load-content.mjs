// First start only: fills an empty database with the site's content (scripts/content.sql).
// Does nothing if any page, setting or clinic exists, so dashboard edits are never overwritten.
// To regenerate content.sql: see "First content" in docs/RUNBOOK.md.
import { readFileSync } from "node:fs";
import pg from "pg";

const url = process.env.MIGRATOR_DATABASE_URL;
if (!url) { console.error("MIGRATOR_DATABASE_URL is required"); process.exit(1); }
const c = new pg.Client({ connectionString: url });
await c.connect();
try {
  await c.query("BEGIN");
  await c.query("SELECT pg_advisory_xact_lock(727274)"); // two containers starting together load it once
  const { rows } = await c.query("SELECT (SELECT count(*) FROM page) + (SELECT count(*) FROM setting) + (SELECT count(*) FROM clinic) AS n");
  if (Number(rows[0].n) > 0) console.log("content: already present, nothing loaded");
  else {
    await c.query(readFileSync(new URL("./content.sql", import.meta.url), "utf8"));
    console.log("content: loaded into the empty database");
  }
  await c.query("COMMIT");
} catch (e) {
  await c.query("ROLLBACK").catch(() => {});
  console.error(`content: not loaded, nothing was changed: ${e.message}`);
  process.exitCode = 1;
} finally {
  await c.end();
}
