// Phase 8 lab Web Vitals (plan 4.7, P8-01 and P8-02): Lighthouse mobile (simulated slow 4G and a
// 4x slower CPU, the Lighthouse default) on key pages in both languages. Gate per page:
// LCP ≤ 2.2 s, CLS ≤ 0.03, TBT ≤ 150 ms (the lab stand-in for INP).
// Usage: node scripts/perf/vitals.mjs [--base http://localhost:3100] [--only /ar,/en] [--runs 3]
// Each page runs --runs times and the median counts, because single lab runs are noisy.
import { parseArgs } from "node:util";
import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";
import { chromium } from "playwright";

const { values } = parseArgs({ options: { base: { type: "string", default: "http://localhost:3100" }, only: { type: "string" }, runs: { type: "string", default: "3" } } });
const BASE = values.base;
const RUNS = Number(values.runs);
export const GATE = { lcp: 2200, cls: 0.03, tbt: 150 };
const PAGES = values.only ? values.only.split(",") : ["/ar", "/en", "/ar/techniques/elite-shot", "/en/techniques", "/ar/book", "/en/journal", "/ar/clinics/tanta", "/en/about"];

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const chrome = await chromeLauncher.launch({ chromePath: chromium.executablePath(), chromeFlags: ["--headless=new", "--no-sandbox"] });
const failures = [];
try {
  for (const path of PAGES) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      const { lhr } = await lighthouse(BASE + path, { port: chrome.port, output: "json", logLevel: "error", onlyCategories: ["performance"] });
      const a = lhr.audits;
      runs.push({ score: Math.round(lhr.categories.performance.score * 100), lcp: a["largest-contentful-paint"].numericValue, cls: a["cumulative-layout-shift"].numericValue, tbt: a["total-blocking-time"].numericValue, fcp: a["first-contentful-paint"].numericValue, lcpEl: a["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node?.snippet ?? "" });
    }
    const m = { score: median(runs.map((r) => r.score)), lcp: median(runs.map((r) => r.lcp)), cls: median(runs.map((r) => r.cls)), tbt: median(runs.map((r) => r.tbt)), fcp: median(runs.map((r) => r.fcp)) };
    const bad = [m.lcp > GATE.lcp && `LCP ${Math.round(m.lcp)} ms`, m.cls > GATE.cls && `CLS ${m.cls.toFixed(3)}`, m.tbt > GATE.tbt && `TBT ${Math.round(m.tbt)} ms`].filter(Boolean);
    console.log(`${bad.length ? "FAIL" : "ok  "} ${path.padEnd(28)} score ${m.score}  FCP ${Math.round(m.fcp)}  LCP ${Math.round(m.lcp)}  CLS ${m.cls.toFixed(3)}  TBT ${Math.round(m.tbt)}  (LCP element: ${runs[0].lcpEl.slice(0, 70)})`);
    if (bad.length) failures.push(`${path}: ${bad.join(", ")}`);
  }
} finally {
  await chrome.kill();
}
console.log(failures.length ? `\n${failures.length} pages over the lab gate.` : "\nAll pages within the lab gate.");
process.exit(failures.length ? 1 : 0);
