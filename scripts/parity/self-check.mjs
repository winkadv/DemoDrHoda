// P0-03: captures the reference three times and checks every run against the first.
// Proves the capture is deterministic before it is used as the oracle.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import { captureAll, readCapture, serveStatic } from "./lib.mjs";
import { compareCaptures, summarize } from "./compare.mjs";

const RUNS = 3;
const server = await serveStatic(path.resolve("reference"), 4400);
const baseUrl = "http://localhost:4400";
const root = fs.mkdtempSync(path.join(os.tmpdir(), "parity-self-"));

const dirs = [];
for (let i = 0; i < RUNS; i++) {
  const out = path.join(root, `run${i}`);
  await captureAll({ target: "reference", baseUrl, out });
  dirs.push(out);
}
server.close();

let failures = 0;
const names = fs.readdirSync(dirs[0]).filter((f) => f.endsWith(".json.gz")).map((f) => f.replace(".json.gz", ""));
for (const name of names) {
  const a = readCapture(path.join(dirs[0], `${name}.json.gz`));
  const pa = PNG.sync.read(fs.readFileSync(path.join(dirs[0], `${name}.png`)));
  for (let i = 1; i < RUNS; i++) {
    const b = readCapture(path.join(dirs[i], `${name}.json.gz`));
    const res = compareCaptures(a, b);
    const pb = PNG.sync.read(fs.readFileSync(path.join(dirs[i], `${name}.png`)));
    let pixels = "size differs";
    if (pa.width === pb.width && pa.height === pb.height) {
      pixels = pixelmatch(pa.data, pb.data, null, pa.width, pa.height, { threshold: 0.1 });
    }
    const ok = res.diffs.length === 0 && res.missing.length === 0 && res.extra.length === 0 && pixels === 0;
    if (!ok) {
      failures++;
      console.log(`FAIL ${name} run0 vs run${i}: ${summarize(res)}, pixel diff ${pixels}`);
      for (const d of res.diffs.slice(0, 5)) console.log("   ", JSON.stringify(d));
    }
  }
  console.log(`${failures ? "..." : "ok  "} ${name}`);
}
console.log(failures ? `\n${failures} non-deterministic comparisons` : `\nAll ${names.length} captures identical across ${RUNS} runs.`);
console.log(`Captures kept in ${root}`);
process.exitCode = failures ? 1 : 0;
