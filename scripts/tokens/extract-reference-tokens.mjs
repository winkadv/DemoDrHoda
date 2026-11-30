// Extracts design tokens from the frozen reference CSS into tests/parity/reference-tokens.json.
// Phase 1's tokens.test.ts asserts tailwind.config.ts matches this file exactly (plan 6.3.6).
import fs from "node:fs";
import path from "node:path";

const html = fs.readFileSync(path.resolve("reference/atelier.html"), "utf8");
const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");

const uniqSorted = (arr, cmp) => [...new Set(arr)].sort(cmp);

// :root custom properties
const rootBlock = css.match(/:root\s*\{([\s\S]*?)\}/)[1];
const vars = Object.fromEntries(
  [...rootBlock.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]),
);

// literal colors used outside var() (hex and rgba)
const literalColors = uniqSorted(
  [...css.replace(rootBlock, "").matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g)].map((m) => m[0].replace(/\s+/g, " ")),
);

const breakpoints = uniqSorted([...css.matchAll(/@media\s*\(max-width:\s*(\d+)px\)/g)].map((m) => +m[1]), (a, b) => b - a);
const zIndex = uniqSorted([...css.matchAll(/z-index:\s*(\d+)/g)].map((m) => +m[1]), (a, b) => a - b);
const durations = uniqSorted([...css.matchAll(/(?<![\w.-])(\.\d+|\d+(?:\.\d+)?)s\b/g)].map((m) => Math.round(parseFloat(m[1]) * 1000)), (a, b) => a - b);
const fontFaces = [...css.matchAll(/@font-face\s*\{([\s\S]*?)\}/g)].map((m) => ({
  family: m[1].match(/font-family:\s*"([^"]+)"/)[1],
  weight: m[1].match(/font-weight:\s*([^;]+);/)[1].trim(),
  display: m[1].match(/font-display:\s*([^;]+);/)[1].trim(),
}));
const radii = uniqSorted([...css.matchAll(/border-radius:\s*([^;]+);/g)].map((m) => m[1].trim()));
const shadows = uniqSorted([...css.matchAll(/box-shadow:\s*([^;]+);/g)].map((m) => m[1].trim()));
const maxWidths = uniqSorted([...css.matchAll(/max-width:\s*(\d+px)\s*;/g)].map((m) => m[1]));

const tokens = {
  source: "reference/atelier.html",
  vars,
  literalColors,
  breakpointsMaxWidth: breakpoints,
  zIndex,
  durationsMs: durations,
  fontFaces,
  radii,
  shadows,
  wrapMaxWidth: css.match(/\.c1 \.wrap\s*\{[^}]*max-width:\s*([^;]+);/)[1].trim(),
  maxWidthsPx: maxWidths,
};

const out = path.resolve("tests/parity/reference-tokens.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(tokens, null, 2) + "\n");
console.log(`Wrote ${out}`);
console.log(`  ${Object.keys(vars).length} :root vars, ${literalColors.length} literal colors, breakpoints ${breakpoints.join(", ")}, z-index ${zIndex.join(", ")}`);
