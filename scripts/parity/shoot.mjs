// Captures parity data. Reference: node scripts/parity/shoot.mjs --target reference --out <dir>
// App (from Phase 1): node scripts/parity/shoot.mjs --target app --base http://localhost:3000 --out <dir>
import path from "node:path";
import { parseArgs } from "node:util";
import { captureAll, serveStatic, VIEWPORTS, BOUNDARY_WIDTHS } from "./lib.mjs";

const { values } = parseArgs({
  options: {
    target: { type: "string", default: "reference" },
    base: { type: "string" },
    out: { type: "string" },
    boundary: { type: "boolean", default: false },
  },
});

const port = 4400;
let server;
let baseUrl = values.base;
if (values.target === "reference") {
  server = await serveStatic(path.resolve("reference"), port);
  baseUrl = `http://localhost:${port}`;
}

const viewports = values.boundary
  ? BOUNDARY_WIDTHS.map((w) => ({ id: `B${w}`, width: w, height: 900 }))
  : VIEWPORTS;

const results = await captureAll({ target: values.target, baseUrl, out: values.out, viewports });
server?.close();

for (const r of results) {
  console.log(`${r.name.padEnd(10)} ${String(r.elements).padStart(5)} elements${r.consoleErrors.length ? `  CONSOLE ERRORS: ${r.consoleErrors.join(" | ")}` : ""}`);
}
const errors = results.filter((r) => r.consoleErrors.length);
if (errors.length) process.exitCode = 1;
