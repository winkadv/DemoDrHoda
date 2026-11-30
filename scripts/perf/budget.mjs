// Phase 8 network budget (plan 4.7, P8-06): loads each page once in a mobile browser with an empty
// cache and sums the compressed bytes the page downloads, by type. "js0" is the JavaScript the HTML
// itself loads (needed to hydrate); "js" adds chunks loaded afterwards (GSAP, booking). Fails when the
// homepage's initial JS or CSS exceeds its budget, total JS exceeds its cap, or a page is too heavy.
// Usage: node scripts/perf/budget.mjs [--base http://localhost:3100] [--json out.json]
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { chromium, devices } from "playwright";

const { values } = parseArgs({ options: { base: { type: "string", default: "http://localhost:3100" }, json: { type: "string" } } });
const BASE = values.base;

/** Budgets in KB of compressed transfer (plan 4.7: home JS ≤ 140 KB gz, home CSS ≤ 30 KB gz). */
export const BUDGET = { homeJs: 140, homeCss: 30, totalJs: 210, pageTotal: 700 };
const PAGES = ["/ar", "/en", "/ar/techniques/elite-shot", "/en/book", "/ar/journal", "/en/clinics/tanta"];

const kind = (type, url) => {
  if (type === "Script") return "js";
  if (type === "Stylesheet") return "css";
  if (type === "Font") return "font";
  if (type === "Image") return "img";
  if (type === "Document") return "html";
  return /\.(woff2?)(\?|$)/.test(url) ? "font" : "other";
};

const browser = await chromium.launch();
const results = [];
const failures = [];
for (const path of PAGES) {
  const context = await browser.newContext({ ...devices["Pixel 7"] });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  const reqs = new Map();
  cdp.on("Network.responseReceived", (e) => reqs.set(e.requestId, { url: e.response.url, kind: kind(e.type, e.response.url), bytes: 0 }));
  cdp.on("Network.loadingFinished", (e) => { const r = reqs.get(e.requestId); if (r) r.bytes = e.encodedDataLength; });
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  // Scroll through the page so lazy images count, as a visitor reading the whole page would.
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } });
  await page.waitForLoadState("networkidle");
  const initial = new Set(await page.evaluate(() => [...document.querySelectorAll('script[src], link[rel=preload][as=script], link[rel=modulepreload]')].map((e) => new URL(e.src || e.href, location.href).href)));
  const sums = { html: 0, js0: 0, js: 0, css: 0, font: 0, img: 0, other: 0 };
  for (const r of reqs.values()) { sums[r.kind] += r.bytes; if (r.kind === "js" && initial.has(r.url)) sums.js0 += r.bytes; }
  const kb = Object.fromEntries(Object.entries(sums).map(([k, v]) => [k, Math.round(v / 102.4) / 10]));
  const total = Math.round((Object.values(sums).reduce((a, b) => a + b, 0) - sums.js0) / 102.4) / 10;
  results.push({ path, ...kb, total, requests: reqs.size });
  console.log(`${path.padEnd(28)} html ${kb.html}  js ${kb.js0} initial / ${kb.js} all  css ${kb.css}  font ${kb.font}  img ${kb.img}  other ${kb.other}  total ${total} KB (${reqs.size} requests)`);
  if (path === "/ar" || path === "/en") {
    if (kb.js0 > BUDGET.homeJs) failures.push(`${path}: initial JS ${kb.js0} KB > ${BUDGET.homeJs} KB`);
    if (kb.css > BUDGET.homeCss) failures.push(`${path}: CSS ${kb.css} KB > ${BUDGET.homeCss} KB`);
  }
  if (kb.js > BUDGET.totalJs) failures.push(`${path}: all JS ${kb.js} KB > ${BUDGET.totalJs} KB`);
  if (total > BUDGET.pageTotal) failures.push(`${path}: total ${total} KB > ${BUDGET.pageTotal} KB`);
  await context.close();
}
await browser.close();
if (values.json) writeFileSync(values.json, JSON.stringify(results, null, 1));
for (const f of failures) console.log(`  FAIL ${f}`);
console.log(failures.length ? `\n${failures.length} budget failures.` : "\nAll pages within budget.");
process.exit(failures.length ? 1 : 0);
