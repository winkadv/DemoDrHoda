// Phase 8 image quality check (owner requirement v0.11: WebP, quality 90, visual quality preserved).
// Captures every visible image as the browser renders it, in three runs of the same pages:
//   original  - the full original file (IMAGE_TRANSFORMS off)
//   lossless  - the production pipeline (srcset/sizes, resize) but encoded as PNG (image-mock --lossless)
//   webp      - the production pipeline as delivered: WebP at quality 90
// then compares them per image: "webp vs lossless" is what the WebP encoding alone changes,
// "webp vs original" is the whole visual change a visitor could see.
// Usage:
//   node scripts/perf/image-quality.mjs capture --label webp --out .tmp/iq   (server running in that mode)
//   node scripts/perf/image-quality.mjs compare --dir .tmp/iq
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { chromium, devices } from "playwright";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { base: { type: "string", default: "http://localhost:3100" }, label: { type: "string" }, out: { type: "string" }, dir: { type: "string" } } });

/** Gate for the encoding alone (webp vs lossless at the same size): visually lossless. */
export const GATE = { ssim: 0.98, psnr: 38, changed: 0.01 };
const CONFIGS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  "desktop-2x": { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  mobile: { ...devices["Pixel 7"] },
};
const PAGES = ["/en", "/ar", "/en/about", "/ar/techniques/elite-shot", "/en/journal", "/ar/clinics/tanta"];

async function capture() {
  const out = `${values.out}/${values.label}`;
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const meta = {};
  for (const [cfgName, cfg] of Object.entries(CONFIGS)) {
    for (const path of PAGES) {
      const ctx = await browser.newContext({ ...cfg, reducedMotion: "reduce" });
      const page = await ctx.newPage();
      const types = new Map();
      page.on("response", (r) => { if (r.request().resourceType() === "image") types.set(r.url(), r.headers()["content-type"]); });
      await page.goto(values.base + path, { waitUntil: "networkidle" });
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
      await page.waitForLoadState("networkidle");
      // Lazy images that stay hidden (e.g. process figures on mobile) never load: wait at most 5 s each.
      await page.evaluate(() => Promise.all([...document.images].filter((i) => i.currentSrc).map((i) => Promise.race([i.decode().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]))));
      const imgs = page.locator("img");
      const n = await imgs.count();
      for (let i = 0; i < n; i++) {
        const img = imgs.nth(i);
        const info = await img.evaluate((el) => ({ visible: el.checkVisibility({ visibilityProperty: true, opacityProperty: false }), w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, src: el.currentSrc }));
        if (!info.visible || info.w < 8 || info.h < 8 || !info.src) continue;
        const id = `${cfgName}${path.replace(/\//g, "_")}_${i}`;
        writeFileSync(`${out}/${id}.png`, await img.screenshot({ animations: "disabled" }));
        meta[id] = { src: info.src, type: types.get(info.src) ?? "", box: [Math.round(info.w), Math.round(info.h)] };
      }
      // The booking aside photo (desktop only: hidden on mobile) appears once the overlay opens.
      if (path === "/en" && cfgName !== "mobile") {
        await page.locator(".c1-hero [data-book]").click();
        const aside = page.locator(".c1-cc__aside img");
        await aside.evaluate((el) => (el.complete && el.currentSrc ? el.decode() : new Promise((r) => el.addEventListener("load", r, { once: true }))));
        await page.waitForTimeout(300);
        const id = `${cfgName}_en_booking-aside`;
        writeFileSync(`${out}/${id}.png`, await aside.screenshot({ animations: "disabled" }));
        const src = await aside.evaluate((el) => el.currentSrc);
        meta[id] = { src, type: types.get(src) ?? "", box: [] };
      }
      await ctx.close();
    }
  }
  await browser.close();
  writeFileSync(`${out}/meta.json`, JSON.stringify(meta, null, 1));
  console.log(`${Object.keys(meta).length} images captured → ${out}`);
}

const load = (f) => PNG.sync.read(readFileSync(f));
function psnr(a, b) {
  let se = 0;
  for (let i = 0; i < a.data.length; i += 4) for (let c = 0; c < 3; c++) se += (a.data[i + c] - b.data[i + c]) ** 2;
  const mse = se / ((a.data.length / 4) * 3);
  return mse === 0 ? Infinity : 10 * Math.log10((255 * 255) / mse);
}
/** Mean SSIM on luminance over 8x8 windows. */
function ssim(a, b) {
  const L = (img, x, y) => { const i = (y * img.width + x) * 4; return 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2]; };
  const C1 = (0.01 * 255) ** 2, C2 = (0.03 * 255) ** 2;
  let sum = 0, n = 0;
  for (let y = 0; y + 8 <= a.height; y += 8) for (let x = 0; x + 8 <= a.width; x += 8) {
    let ma = 0, mb = 0;
    for (let j = 0; j < 8; j++) for (let k = 0; k < 8; k++) { ma += L(a, x + k, y + j); mb += L(b, x + k, y + j); }
    ma /= 64; mb /= 64;
    let va = 0, vb = 0, cov = 0;
    for (let j = 0; j < 8; j++) for (let k = 0; k < 8; k++) { const da = L(a, x + k, y + j) - ma, db = L(b, x + k, y + j) - mb; va += da * da; vb += db * db; cov += da * db; }
    va /= 63; vb /= 63; cov /= 63;
    sum += ((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2)); n++;
  }
  return n ? sum / n : 1;
}

function compare() {
  const dir = values.dir;
  const meta = Object.fromEntries(["original", "lossless", "webp"].map((l) => [l, JSON.parse(readFileSync(`${dir}/${l}/meta.json`, "utf8"))]));
  const failures = [];
  const rows = [];
  for (const id of Object.keys(meta.webp)) {
    const w = load(`${dir}/webp/${id}.png`);
    const row = { id, type: meta.webp[id].type, src: meta.webp[id].src.replace(/^.*cdn-cgi\/image\/([^/]+)\/.*$/, "$1") };
    if (!/^image\/webp/.test(row.type)) failures.push(`${id}: delivered as ${row.type || "unknown"}, not WebP`);
    for (const ref of ["lossless", "original"]) {
      if (!meta[ref][id]) { row[ref] = "missing"; failures.push(`${id}: not captured in ${ref} run`); continue; }
      const r = load(`${dir}/${ref}/${id}.png`);
      if (r.width !== w.width || r.height !== w.height) { row[ref] = `size ${r.width}x${r.height} vs ${w.width}x${w.height}`; failures.push(`${id}: size differs from ${ref}`); continue; }
      const changed = pixelmatch(r.data, w.data, null, w.width, w.height, { threshold: 0.1 }) / (w.width * w.height);
      row[ref] = { ssim: +ssim(r, w).toFixed(4), psnr: +psnr(r, w).toFixed(1), changed: +(changed * 100).toFixed(3) };
    }
    const enc = row.lossless;
    if (typeof enc === "object" && (enc.ssim < GATE.ssim || enc.psnr < GATE.psnr || enc.changed / 100 > GATE.changed)) failures.push(`${id}: WebP encoding changes the image (SSIM ${enc.ssim}, PSNR ${enc.psnr} dB, ${enc.changed}% pixels)`);
    rows.push(row);
  }
  for (const r of rows) {
    const f = (x) => (typeof x === "object" ? `SSIM ${x.ssim.toFixed(4)} PSNR ${String(x.psnr).padStart(4)} dB changed ${x.changed}%` : x);
    console.log(`${r.id.padEnd(40)} ${r.type.padEnd(11)} ${r.src.padEnd(30)} enc: ${f(r.lossless)} | total: ${f(r.original)}`);
  }
  const worst = (k, ref) => Math.min(...rows.filter((r) => typeof r[ref] === "object").map((r) => r[ref][k]));
  console.log(`\n${rows.length} images. Encoding only (webp vs lossless): worst SSIM ${worst("ssim", "lossless")}, worst PSNR ${worst("psnr", "lossless")} dB. Total (webp vs original): worst SSIM ${worst("ssim", "original")}, worst PSNR ${worst("psnr", "original")} dB.`);
  for (const f of failures) console.log(`  FAIL ${f}`);
  console.log(failures.length ? `${failures.length} failures.` : "All images WebP and visually unchanged by the encoding.");
  process.exit(failures.length ? 1 : 0);
}

if (positionals[0] === "capture") await capture();
else if (positionals[0] === "compare") compare();
else { console.error("Usage: image-quality.mjs capture --label <name> --out <dir> | compare --dir <dir>"); process.exit(1); }
