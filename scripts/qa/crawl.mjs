// P4-01: crawl every internal link reachable from /ar and /en; no 4xx/5xx, no href="#".
// Usage: node scripts/qa/crawl.mjs [--base http://localhost:3100]
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { base: { type: "string", default: "http://localhost:3100" } } });
const BASE = values.base;
const origin = new URL(BASE).origin;

const queue = ["/ar", "/en"];
const seen = new Set(queue);
const failures = [];
let pages = 0;

const hrefsOf = (html) => [...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));

while (queue.length) {
  const path = queue.shift();
  const res = await fetch(`${BASE}${path}`, { redirect: "manual" });
  pages++;
  if (res.status >= 300 && res.status < 400) {
    const to = new URL(res.headers.get("location"), BASE);
    if (to.origin === origin && !seen.has(to.pathname)) { seen.add(to.pathname); queue.push(to.pathname); }
    continue;
  }
  if (res.status >= 400) { failures.push(`${path} → ${res.status}`); continue; }
  if (!(res.headers.get("content-type") ?? "").includes("text/html")) continue;
  const html = await res.text();
  for (const href of hrefsOf(html)) {
    if (href === "#") { failures.push(`${path}: href="#"`); continue; }
    if (href.startsWith("#") || /^(mailto|tel|data):/.test(href)) continue;
    const url = new URL(href, `${BASE}${path}`);
    if (url.origin !== origin) continue;
    const p = url.pathname;
    if (/\.(png|jpe?g|webp|avif|svg|ico|woff2?|xml|txt)$/.test(p)) continue;
    if (!seen.has(p)) { seen.add(p); queue.push(p); }
  }
}

console.log(`Crawled ${pages} URLs from /ar and /en.`);
for (const f of failures) console.log(`  FAIL ${f}`);
console.log(failures.length ? `\n${failures.length} failures` : "No 4xx/5xx, no dead links.");
process.exitCode = failures.length ? 1 : 0;
