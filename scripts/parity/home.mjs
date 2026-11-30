// Homepage parity (plan 11.3, 11.4): full page, every element, vs reference/atelier.html.
// Usage: node scripts/parity/home.mjs [--base http://localhost:3100] [--only V9,V1] [--lang ar] [--boundary] [--pixels]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import { captureAll, readCapture, serveStatic, VIEWPORTS, BOUNDARY_WIDTHS } from "./lib.mjs";
import { compareCaptures, summarize } from "./compare.mjs";

const { values } = parseArgs({
  options: {
    base: { type: "string", default: "http://localhost:3100" },
    only: { type: "string" },
    lang: { type: "string" },
    boundary: { type: "boolean", default: false },
    pixels: { type: "boolean", default: false },
    verbose: { type: "boolean", default: false },
  },
});

/** Approved structural deviations (plan 11.3 step 5): reference elements that no longer exist. */
const structureMap = JSON.parse(fs.readFileSync(path.resolve("tests/parity/structure-map.json"), "utf8"));
const ignoreKeys = structureMap.referenceOnly.map((x) => x.key);
const allowlistFile = JSON.parse(fs.readFileSync(path.resolve("tests/parity/allowlist.json"), "utf8"));
const allowlist = allowlistFile.entries;
/** Approved copy deviations: these boxes are blanked in both screenshots (styles are still compared). */
const masks = (allowlistFile.pixelMasks ?? []).map((m) => m.selector);

let viewports = values.boundary ? BOUNDARY_WIDTHS.map((w) => ({ id: `B${w}`, width: w, height: 900 })) : VIEWPORTS;
if (values.only) viewports = viewports.filter((v) => values.only.split(",").includes(v.id));
const langs = values.lang ? [values.lang] : ["en", "ar"];

const root = fs.mkdtempSync(path.join(os.tmpdir(), "parity-home-"));
const server = await serveStatic(path.resolve("reference"), 4400);
await captureAll({ target: "reference", baseUrl: "http://localhost:4400", out: path.join(root, "ref"), viewports, langs, screenshots: values.pixels, masks });
server.close();
await captureAll({ target: "app", baseUrl: values.base, out: path.join(root, "app"), viewports, langs, screenshots: values.pixels, masks });

let failing = 0;
const byProp = new Map();
for (const lang of langs) {
  for (const vp of viewports) {
    const name = `${vp.id}-${lang}`;
    const a = readCapture(path.join(root, "ref", `${name}.json.gz`)), b = readCapture(path.join(root, "app", `${name}.json.gz`));
    // Reference-only subtrees (approved removals) are ignored with all their descendants.
    for (const k of Object.keys(a.entries)) if (ignoreKeys.some((x) => k === x || k.startsWith(`${x} `))) delete a.entries[k];
    const res = compareCaptures(a, b, { allowlist });
    // Elements added by the app on purpose (e.g. none on the homepage) must be listed too.
    res.extra = res.extra.filter((k) => !structureMap.appOnly.some((x) => x.key === k));
    let pixels = "";
    if (values.pixels) {
      const pa = PNG.sync.read(fs.readFileSync(path.join(root, "ref", `${name}.png`))), pb = PNG.sync.read(fs.readFileSync(path.join(root, "app", `${name}.png`)));
      if (pa.width !== pb.width || pa.height !== pb.height) pixels = `, screenshot size ${pa.width}x${pa.height} vs ${pb.width}x${pb.height}`;
      else {
        const rects = ["ref", "app"].flatMap((side) => JSON.parse(fs.readFileSync(path.join(root, side, `${name}.masks.json`), "utf8")));
        for (const img of [pa, pb]) for (const r of rects) {
          for (let y = Math.max(0, r.y); y < Math.min(img.height, r.y + r.h); y++) img.data.fill(0, (y * img.width + Math.max(0, r.x)) * 4, (y * img.width + Math.min(img.width, r.x + r.w)) * 4);
        }
        const diff = new PNG({ width: pa.width, height: pa.height });
        const n = pixelmatch(pa.data, pb.data, diff.data, pa.width, pa.height, { threshold: 0.1, diffMask: true });
        pixels = `, ${n} px differ (${((n / (pa.width * pa.height)) * 100).toFixed(4)}%)`;
        if (n) fs.writeFileSync(path.join(root, `${name}-diff.png`), PNG.sync.write(diff));
        if (n / (pa.width * pa.height) > 0.001) res.pixelFail = true;
      }
    }
    const ok = !res.diffs.length && !res.missing.length && !res.extra.length && !res.pixelFail;
    if (!ok) failing++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name.padEnd(9)} ${summarize(res)}${pixels}`);
    for (const d of res.diffs) {
      const k = `${d.where} ${d.prop}`;
      if (!byProp.has(k)) byProp.set(k, []);
      byProp.get(k).push(`${name} ${d.key}: ${JSON.stringify(d.a)} vs ${JSON.stringify(d.b)}`);
    }
    if (res.missing.length) console.log("     missing:", res.missing.slice(0, values.verbose ? 200 : 6).join(" | "));
    if (res.extra.length) console.log("     extra:", res.extra.slice(0, values.verbose ? 200 : 6).join(" | "));
  }
}
if (byProp.size) {
  console.log("\nDifferences by property (count, first example):");
  for (const [k, list] of [...byProp].sort((x, y) => y[1].length - x[1].length).slice(0, values.verbose ? 400 : 40)) console.log(`  ${String(list.length).padStart(4)}x ${k}\n        ${list[0]}`);
}
console.log(failing ? `\n${failing} failing captures. Data in ${root}` : `\nHomepage matches the reference in all ${viewports.length * langs.length} captures. Data in ${root}`);
process.exitCode = failing ? 1 : 0;
