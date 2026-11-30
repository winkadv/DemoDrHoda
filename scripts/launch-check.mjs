// Launch safety net (plan 15.2 D-20, kept in v0.6): fails while any published review, result or
// article is still flagged as a sample. Read-only.
// Usage: DATABASE_URL=... npm run launch:check
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL is required"); process.exit(1); }
const c = new pg.Client({ connectionString: url });
await c.connect();
try {
  const checks = [
    ["sample reviews (testimonial)", "SELECT count(*)::int AS n FROM testimonial WHERE is_sample AND status = 'published' AND archived_at IS NULL"],
    ["sample results (result_case)", "SELECT count(*)::int AS n FROM result_case WHERE is_sample AND status = 'published' AND archived_at IS NULL"],
    ["sample articles", "SELECT count(DISTINCT a.id)::int AS n FROM article a JOIN article_translation t ON t.article_id = a.id WHERE a.is_sample AND t.status = 'published' AND a.archived_at IS NULL"],
  ];
  let failed = 0;
  for (const [label, sql] of checks) {
    const { n } = (await c.query(sql)).rows[0];
    console.log(`${n ? "FAIL" : "ok  "} ${label}: ${n} still published`);
    if (n) failed++;
  }
  console.log(failed ? "\nLaunch blocked: replace or archive the sample content first." : "\nNo sample content is published.");
  process.exitCode = failed ? 1 : 0;
} finally {
  await c.end();
}
