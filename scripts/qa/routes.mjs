// Phase 3 route QA (plan 12, Phase 3 gate): every inner route in both languages.
// Usage: node scripts/qa/routes.mjs [--base http://localhost:3100]
import { parseArgs } from "node:util";
import { chromium } from "playwright";

const { values } = parseArgs({ options: { base: { type: "string", default: "http://localhost:3100" } } });
const BASE = values.base;

const ROUTES = [
  { path: "", types: ["WebPage"] },
  { path: "/techniques", types: ["CollectionPage", "ItemList", "BreadcrumbList"] },
  ...["elite-shot", "elite-plus", "elite-less", "elite-fit", "elite-tide"].map((s) => ({ path: `/techniques/${s}`, types: ["MedicalWebPage", "Service", "BreadcrumbList"] })),
  { path: "/clinics", types: ["CollectionPage", "MedicalClinic", "BreadcrumbList"] },
  { path: "/journal", types: ["CollectionPage", "ItemList", "BreadcrumbList"] },
  { path: "/journal/category/appetite", types: ["CollectionPage", "BreadcrumbList"] },
  { path: "/faq", types: ["FAQPage", "BreadcrumbList"] },
  { path: "/privacy", types: ["WebPage", "BreadcrumbList"], noindex: true },
  // Phase 4 (v0.5): pages sharing homepage content, booking, comparison, quiz, clinics, legal.
  { path: "/about", types: ["ProfilePage", "Person", "BreadcrumbList"] },
  { path: "/process", types: ["WebPage", "BreadcrumbList"] },
  { path: "/results", types: ["CollectionPage", "BreadcrumbList"] }, // indexable since v0.6 (decision 4)
  { path: "/book", types: ["WebPage", "BreadcrumbList"] },
  { path: "/techniques/compare", types: ["WebPage", "BreadcrumbList"] },
  { path: "/techniques/which-elite-suits-me", types: ["WebPage", "BreadcrumbList"] },
  ...["tanta", "zagazig", "cairo-cms-mall"].map((s) => ({ path: `/clinics/${s}`, types: ["MedicalClinic", "BreadcrumbList"] })),
  { path: "/medical-disclaimer", types: ["WebPage", "BreadcrumbList"] },
];

const browser = await chromium.launch();
const failures = [];
const fail = (m) => { failures.push(m); console.log(`  FAIL ${m}`); };

// Article URLs come from the journal page, so slugs are never hardcoded.
async function articlePaths(locale) {
  const page = await browser.newPage();
  await page.goto(`${BASE}/${locale}/journal`);
  const hrefs = await page.$$eval('a[href*="/journal/"]', (as) => as.map((a) => a.getAttribute("href")).filter((h) => !/\/journal\/(page|category)/.test(h)));
  await page.close();
  return [...new Set(hrefs)].filter((h) => h.split("/").length === 4);
}

for (const locale of ["ar", "en"]) {
  const articles = (await articlePaths(locale)).map((h) => ({ path: h.replace(`/${locale}`, ""), types: ["MedicalWebPage", "BlogPosting", "BreadcrumbList"], noindex: true, sample: true }));
  for (const r of [...ROUTES, ...articles]) {
    for (const width of [375, 820, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
      const page = await context.newPage();
      const errors = [];
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      page.on("pageerror", (e) => errors.push(String(e)));
      const url = `${BASE}/${locale}${r.path}`;
      const res = await page.goto(url, { waitUntil: "networkidle" });
      const label = `${locale}${r.path || "/"} @${width}`;
      if (res.status() !== 200) fail(`${label}: status ${res.status()}`);
      const info = await page.evaluate(() => {
        const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent);
        return {
          lang: document.documentElement.lang, dir: document.documentElement.dir,
          h1: document.querySelectorAll("h1").length,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
          hreflang: Object.fromEntries([...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => [l.getAttribute("hreflang"), l.getAttribute("href")])),
          robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "",
          title: document.title, description: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
          ld,
          deadLinks: [...document.querySelectorAll("a[href]")].filter((a) => a.getAttribute("href") === "#" && !a.closest("[data-success]")).length,
          // Contacts (v0.5): no WhatsApp or phone link without a number.
          emptyContacts: [...document.querySelectorAll('a[href^="https://wa.me/"], a[href^="tel:"]')].filter((a) => !/^(https:\/\/wa\.me\/\d{8,}|tel:\+\d{8,})/.test(a.getAttribute("href"))).length,
          visibleBreadcrumb: !!document.querySelector('nav[aria-label*="readcrumb" i], .breadcrumb, [class*="breadcrumb"]'),
        };
      });
      if (info.lang !== locale || info.dir !== (locale === "ar" ? "rtl" : "ltr")) fail(`${label}: lang/dir ${info.lang}/${info.dir}`);
      if (info.h1 !== 1) fail(`${label}: ${info.h1} h1 elements`);
      if (info.overflow > 0) fail(`${label}: horizontal overflow ${info.overflow}px`);
      if (errors.length) fail(`${label}: console errors: ${errors.join(" | ")}`);
      if (info.deadLinks) fail(`${label}: ${info.deadLinks} href="#" links`);
      if (info.emptyContacts) fail(`${label}: ${info.emptyContacts} WhatsApp/phone links without a number`);
      if (info.visibleBreadcrumb) fail(`${label}: visible breadcrumb element`);
      if (width === 1280) {
        if (info.canonical !== url) fail(`${label}: canonical ${info.canonical}`);
        if (!info.hreflang["x-default"]) fail(`${label}: no x-default`);
        if (info.hreflang[locale] !== url) fail(`${label}: hreflang ${locale} ${info.hreflang[locale]}`);
        if (!info.title || !info.description) fail(`${label}: empty title/description`);
        if (r.noindex && !/noindex/.test(info.robots)) fail(`${label}: should be noindex, robots="${info.robots}"`);
        if (!r.noindex && /noindex/.test(info.robots)) fail(`${label}: unexpected noindex`);
        let types = [];
        try { types = info.ld.flatMap((t) => JSON.parse(t)["@graph"].map((n) => n["@type"])); } catch (e) { fail(`${label}: JSON-LD does not parse (${e.message})`); }
        for (const t of r.types) if (!types.includes(t)) fail(`${label}: JSON-LD lacks ${t} (has ${types.join(",")})`);
        if (r.path && !types.includes("BreadcrumbList")) fail(`${label}: no BreadcrumbList`);
        // Reciprocal hreflang: the alternate page points back here.
        const other = locale === "ar" ? "en" : "ar";
        if (info.hreflang[other]) {
          const p2 = await context.newPage();
          await p2.goto(info.hreflang[other]);
          const back = await p2.evaluate((l) => document.querySelector(`link[rel="alternate"][hreflang="${l}"]`)?.getAttribute("href"), locale);
          if (back !== url) fail(`${label}: hreflang not reciprocal (${other} page points to ${back})`);
          await p2.close();
        }
      }
      await context.close();
    }
    console.log(`ok checked ${locale}${r.path || "/"}`);
  }
}

// 404s: unknown route, out-of-range page, stray path.
const page = await browser.newPage();
for (const [path, expect] of [["/ar/does-not-exist", 404], ["/en/journal/page/99", 404], ["/en/journal/page/abc", 404], ["/ar/techniques/nope", 404], ["/en/journal/category/nope", 404], ["/en/clinics/nope", 404], ["/en/results/page/2", 404], ["/ar/faq/nope", 404]]) {
  const res = await page.goto(`${BASE}${path}`);
  if (res.status() !== expect) fail(`${path}: status ${res.status()} (expected ${expect})`);
  else console.log(`ok ${path} → ${expect}`);
}
const r1 = await page.goto(`${BASE}/en/journal/page/1`);
if (!r1.url().endsWith("/en/journal")) fail(`/en/journal/page/1 did not redirect to /en/journal (${r1.url()})`); else console.log("ok /en/journal/page/1 → /en/journal");
const stray = await page.goto(`${BASE}/xyz`);
if (!/\/(ar|en)\/xyz$/.test(stray.url()) || stray.status() !== 404) fail(`/xyz → ${stray.url()} ${stray.status()}`); else console.log(`ok /xyz → ${stray.url()} 404`);
await browser.close();

console.log(failures.length ? `\n${failures.length} failures` : "\nAll route checks passed.");
process.exitCode = failures.length ? 1 : 0;
