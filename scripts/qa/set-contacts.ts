/**
 * LOCAL QA ONLY: sets (or clears) the global contacts through the same saveContacts function the
 * Phase 6 editor will use, then asks the running app to revalidate. Never point this at a database
 * with real data (plan 15.4).
 * Usage: npx tsx scripts/qa/set-contacts.ts --fill | --clear  [--base http://localhost:3100]
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../../src/server/db/schema";
import { saveContacts } from "../../src/server/settings/contacts";

const fill = process.argv.includes("--fill");
const base = process.argv[process.argv.indexOf("--base") + 1]?.startsWith("http") ? process.argv[process.argv.indexOf("--base") + 1]! : "http://localhost:3100";
const url = process.env.DATABASE_URL;
if (!url || !/@localhost[:/]/.test(url)) throw new Error("Refusing: DATABASE_URL must point to localhost");

const pool = new Pool({ connectionString: url });
try {
  const names = ["Instagram", "Facebook", "TikTok", "YouTube"];
  const r = await saveContacts(drizzle(pool, { schema }), fill
    ? { phone: "0120 000 0001", whatsapp: "0100 000 0002", socials: names.map((name) => ({ name, url: `https://example.com/${name.toLowerCase()}` })) }
    : { phone: "", whatsapp: "", socials: names.map((name) => ({ name, url: "" })) });
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const res = await fetch(`${base}/api/revalidate`, { method: "POST", headers: { authorization: `Bearer ${process.env.REVALIDATE_SECRET}`, "content-type": "application/json" }, body: JSON.stringify({ change: { type: "settings" } }) });
  console.log(fill ? "contacts filled (test values)" : "contacts cleared", "→ revalidate", res.status);
} finally {
  await pool.end();
}
