// Post-deploy cache warm-up (plan 3.2): requests every sitemap URL once so ISR pages are rendered
// and cached before visitors arrive. Read-only; safe to run any time.
// Usage: node scripts/warmup.mjs <site url>   (defaults to SITE_URL)
const base = (process.argv[2] ?? process.env.SITE_URL ?? "").replace(/\/$/, "");
if (!/^https?:\/\//.test(base)) { console.error("Usage: node scripts/warmup.mjs <site url>"); process.exit(1); }

const xml = await (await fetch(`${base}/sitemap.xml`)).text();
const urls = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&")))];
let failed = 0;
const started = Date.now();
// A few at a time: enough to be quick, gentle on a small VPS.
for (let i = 0; i < urls.length; i += 4) {
  await Promise.all(urls.slice(i, i + 4).map(async (u) => {
    const r = await fetch(u, { headers: { "user-agent": "drhoda-warmup" } }).catch(() => null);
    if (!r?.ok) { failed++; console.log(`  ${r?.status ?? "ERR"} ${u}`); }
  }));
}
console.log(`Warmed ${urls.length - failed}/${urls.length} URLs in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
process.exitCode = failed ? 1 : 0;
