// Data-preservation guard (plan 7.6, 10.1). Fails if any migration contains destructive SQL
// unless the file carries the owner-approval marker:
//   -- approved-destructive: <owner name> <YYYY-MM-DD> <reason>
// Usage: node scripts/check-migrations.mjs [drizzle]
import fs from "node:fs";
import path from "node:path";

export const DESTRUCTIVE = [
  [/\bDROP\s+TABLE\b/i, "DROP TABLE"],
  [/\bDROP\s+COLUMN\b/i, "DROP COLUMN"],
  [/\bDROP\s+SCHEMA\b/i, "DROP SCHEMA"],
  [/\bDROP\s+TYPE\b/i, "DROP TYPE"],
  [/(?<!\bBEFORE\s)(?<!\bOR\s)\bTRUNCATE\b(?!\s+ON\b)/i, "TRUNCATE"],
  [/\bDELETE\s+FROM\b/i, "DELETE FROM"],
  [/\bALTER\s+COLUMN\s+["\w]+\s+(SET\s+DATA\s+)?TYPE\b/i, "ALTER COLUMN ... TYPE (potentially lossy)"],
  [/\bDROP\s+INDEX\b/i, "DROP INDEX"],
  [/\bDROP\s+CONSTRAINT\b/i, "DROP CONSTRAINT"],
];

const APPROVAL = /^--\s*approved-destructive:\s*\S+.*\d{4}-\d{2}-\d{2}\s+\S+/m;

/** Returns violations for one migration's SQL text. */
export function checkSql(sqlText) {
  if (APPROVAL.test(sqlText)) return [];
  const code = sqlText.replace(/--.*$/gm, ""); // ignore comments
  return DESTRUCTIVE.filter(([re]) => re.test(code)).map(([, label]) => label);
}

export function checkDir(dir) {
  const problems = [];
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) {
    const found = checkSql(fs.readFileSync(path.join(dir, f), "utf8"));
    if (found.length) problems.push(`${f}: ${found.join(", ")}`);
  }
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const dir = process.argv[2] || "drizzle";
  const problems = checkDir(dir);
  if (problems.length) {
    console.error("Destructive migrations need written owner approval (plan 15.4):\n  " + problems.join("\n  "));
    process.exit(1);
  }
  const files = fs.readdirSync(dir).filter((n) => n.endsWith(".sql"));
  const approved = files.filter((f) => APPROVAL.test(fs.readFileSync(path.join(dir, f), "utf8")));
  console.log(`check-migrations: ${files.length} migrations, no unapproved destructive SQL${approved.length ? ` (owner-approved: ${approved.join(", ")})` : ""}.`);
}
