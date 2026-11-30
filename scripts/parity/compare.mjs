// Compares two collector outputs (plan Section 11.3 tolerances).
// Usage as a module: compareCaptures(a, b, { allowlist }) -> { diffs, missing, extra }

const BOX_TOL = 0.5;
const NUM_TOL = 0.01;

const numRe = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;

/** Parses #rgb, #rrggbb, #rrggbbaa, rgb() and rgba() into [r, g, b, a]; otherwise null. */
export function parseColor(v) {
  const s = String(v).trim().toLowerCase();
  let m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
    if (h.length !== 6 && h.length !== 8) return null;
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
  }
  m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/);
  if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
  return null;
}

/**
 * Custom properties are compared as authored tokens. The CSS minifier may respell colors
 * (#DCC5AD → #dcc5ad, rgba(...) → hex8), so colors compare by value: RGB exact, alpha within
 * the 1/255 step browsers render at.
 */
function customPropEqual(a, b) {
  if (a === b) return true;
  if (a == null || b == null) return false;
  const ca = parseColor(a), cb = parseColor(b);
  if (ca && cb) return ca[0] === cb[0] && ca[1] === cb[1] && ca[2] === cb[2] && Math.abs(ca[3] - cb[3]) <= 1 / 255;
  return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
}

/** Equal within NUM_TOL for every number in the value, identical otherwise. */
function valuesEqual(a, b) {
  if (a === b) return true;
  if (a == null || b == null) return false;
  const na = a.match(numRe), nb = b.match(numRe);
  if (!na || !nb || na.length !== nb.length) return false;
  if (a.replace(numRe, "#") !== b.replace(numRe, "#")) return false;
  return na.every((x, i) => Math.abs(parseFloat(x) - parseFloat(nb[i])) <= NUM_TOL);
}

function compareStyles(sa, sb, where, key, allow, diffs) {
  if (!sa && !sb) return;
  if (!sa || !sb) {
    if (!allow(key, where)) diffs.push({ key, where, prop: "(presence)", a: !!sa, b: !!sb });
    return;
  }
  const props = new Set([...Object.keys(sa), ...Object.keys(sb)]);
  for (const p of props) {
    if (p.startsWith("--") ? customPropEqual(sa[p], sb[p]) : valuesEqual(sa[p], sb[p])) continue;
    if (allow(key, p)) continue;
    diffs.push({ key, where, prop: p, a: sa[p], b: sb[p] });
  }
}

/**
 * @param {{entries: Record<string, any>}} a reference capture
 * @param {{entries: Record<string, any>}} b candidate capture
 * @param {{ allowlist?: {key: string, prop: string}[], ignoreKeys?: string[] }} [opts]
 */
export function compareCaptures(a, b, opts = {}) {
  const allowlist = opts.allowlist || [];
  const ignore = new Set(opts.ignoreKeys || []);
  // `keyPrefix` approves a subtree (for example an approved copy change); `props` lists several properties.
  const keyMatch = (x, key) => x.key === key || x.key === "*" || (x.keyPrefix && (key === x.keyPrefix || key.startsWith(`${x.keyPrefix} `)));
  const propMatch = (x, prop) => x.prop === prop || x.prop === "*" || (x.props || []).includes(prop);
  const allow = (key, prop) => allowlist.some((x) => keyMatch(x, key) && propMatch(x, prop));
  const diffs = [], missing = [], extra = [];

  for (const [key, ea] of Object.entries(a.entries)) {
    if (ignore.has(key)) continue;
    const eb = b.entries[key];
    if (!eb) { missing.push(key); continue; }
    if (ea.tag !== eb.tag && !allow(key, "(tag)")) diffs.push({ key, where: "tag", prop: "(tag)", a: ea.tag, b: eb.tag });
    const boxDiff = ea.box.some((v, i) => Math.abs(v - eb.box[i]) > BOX_TOL);
    if (boxDiff && !allow(key, "(box)")) diffs.push({ key, where: "box", prop: "(box)", a: ea.box, b: eb.box });
    compareStyles(ea.style, eb.style, "element", key, allow, diffs);
    compareStyles(ea.before, eb.before, "::before", key, allow, diffs);
    compareStyles(ea.after, eb.after, "::after", key, allow, diffs);
  }
  for (const key of Object.keys(b.entries)) {
    if (!a.entries[key] && !ignore.has(key)) extra.push(key);
  }
  return { diffs, missing, extra };
}

export function summarize(result) {
  return `${result.diffs.length} style/box differences, ${result.missing.length} missing, ${result.extra.length} extra`;
}
