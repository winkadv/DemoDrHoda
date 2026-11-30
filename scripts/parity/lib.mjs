// Shared capture helpers for the parity tooling (plan Section 11.2).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { chromium } from "playwright";
import { collectInPage, KEEP_CUSTOM_PROPS, referenceClassVocabulary } from "./collect.mjs";

export const HOOK_VOCABULARY = referenceClassVocabulary(fs.readFileSync(path.resolve("reference/atelier.html"), "utf8"));

/** One viewport per breakpoint band (plan 11.2). */
export const VIEWPORTS = [
  { id: "V1", width: 375, height: 812 },
  { id: "V2", width: 500, height: 900 },
  { id: "V3", width: 540, height: 960 },
  { id: "V4", width: 720, height: 1024 },
  { id: "V5", width: 820, height: 1180 },
  { id: "V6", width: 900, height: 1000 },
  { id: "V7", width: 1024, height: 768 },
  { id: "V8", width: 1150, height: 800 },
  { id: "V9", width: 1280, height: 800 },
  { id: "V10", width: 1920, height: 1080 },
];

/** Exact breakpoint widths and +1px (plan 11.2 boundary sweep). */
export const BOUNDARY_WIDTHS = [480, 481, 520, 521, 560, 561, 760, 761, 860, 861, 960, 961, 1100, 1101, 1180, 1181];

export const LANGS = ["en", "ar"];
export const FIXED_TIME = new Date("2026-10-14T10:00:00+02:00");

const MIME = {
  ".html": "text/html; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg",
  ".ttf": "font/ttf", ".css": "text/css", ".js": "text/javascript",
};

/** Minimal static server for the frozen reference folder. */
export function serveStatic(root, port) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = path.join(root, urlPath === "/" ? "atelier.html" : urlPath);
    if (!file.startsWith(path.resolve(root)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end(); return;
    }
    res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

/** Reference uses localStorage for the language; the app uses /ar and /en URLs. */
export function urlFor(target, baseUrl, lang, appPath = "") {
  return target === "reference" ? `${baseUrl}/atelier.html` : `${baseUrl}/${lang}${appPath}`;
}

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  // Full scroll pass so lazy content and scroll-driven states initialize, then back to top.
  await page.evaluate(async () => {
    const step = window.innerHeight;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 30));
    }
    window.scrollTo(0, 0);
    // Lazy images load after the scroll pass; wait until every image is loaded and decoded and
    // layout has settled, so computed values (auto margins) and screenshots are stable.
    // Only rendered images (lazy images inside hidden elements never load), each capped at 5 s.
    const rendered = [...document.images].filter((img) => img.getClientRects().length > 0);
    const settled = (img) => (img.complete ? (img.decode?.() ?? Promise.resolve()).catch(() => {}) : new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); }));
    await Promise.all(rendered.map((img) => Promise.race([settled(img), new Promise((r) => setTimeout(r, 5000))])));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    // Chrome can report a stale auto margin (0px) for boxes whose layout was reused from cache,
    // although the box is placed correctly. One forced full relayout makes reported values exact.
    document.documentElement.style.width = `${document.documentElement.clientWidth - 1}px`;
    void document.documentElement.offsetWidth;
    document.documentElement.style.width = "";
    void document.documentElement.offsetWidth;
  });
  await page.waitForTimeout(400);
}

/**
 * Captures state S1 (default, top of page) for every viewport and language.
 * Writes <out>/<viewport>-<lang>.json.gz and .png
 */
export async function captureAll({ target, baseUrl, out, viewports = VIEWPORTS, langs = LANGS, screenshots = true, roots, appPath = "", masks = [] }) {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const lang of langs) {
      for (const vp of viewports) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          reducedMotion: "reduce",
          deviceScaleFactor: 1,
        });
        if (target === "reference") {
          await context.addInitScript((l) => { try { localStorage.setItem("hh-lang", l); } catch {} }, lang);
        }
        const page = await context.newPage();
        const consoleErrors = [];
        page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
        page.on("pageerror", (e) => consoleErrors.push(String(e)));
        await page.clock.setFixedTime(FIXED_TIME);
        await page.goto(urlFor(target, baseUrl, lang, appPath), { waitUntil: "networkidle" });
        await settle(page);
        const data = await page.evaluate(collectInPage, { lang, keepCustomProps: KEEP_CUSTOM_PROPS, hookVocabulary: HOOK_VOCABULARY, roots });
        const name = `${vp.id ?? vp.width}-${lang}`;
        fs.writeFileSync(path.join(out, `${name}.json.gz`), zlib.gzipSync(JSON.stringify(data)));
        // Page-coordinate boxes of approved pixel masks (tests/parity/allowlist.json "pixelMasks").
        const rects = await page.evaluate((sels) => sels.flatMap((sel) => [...document.querySelectorAll(sel)].map((el) => {
          const r = el.getBoundingClientRect();
          return { x: Math.floor(r.left + window.scrollX), y: Math.floor(r.top + window.scrollY), w: Math.ceil(r.width) + 1, h: Math.ceil(r.height) + 1 };
        })), masks);
        fs.writeFileSync(path.join(out, `${name}.masks.json`), JSON.stringify(rects));
        if (screenshots) {
          // Chrome occasionally paints one frame of a full-page capture with a stale text size for a
          // single vw-sized line (DOM and computed styles are correct). Shoot until two consecutive
          // captures are identical (max 4) so one bad frame cannot decide the result.
          let shot = await page.screenshot({ fullPage: true, animations: "disabled" });
          for (let i = 0; i < 3; i++) {
            const again = await page.screenshot({ fullPage: true, animations: "disabled" });
            if (again.equals(shot)) break;
            console.warn(`  note ${name}: unstable full-page frame, retaking`);
            shot = again;
          }
          fs.writeFileSync(path.join(out, `${name}.png`), shot);
        }
        results.push({ name, elements: Object.keys(data.entries).length, consoleErrors });
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  return results;
}

export function readCapture(file) {
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString("utf8"));
}
