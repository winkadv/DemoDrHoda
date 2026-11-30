// Cloudflare setup (plan 8.8). DRY RUN BY DEFAULT: prints every change; --apply performs them.
// Idempotent, never deletes anything, leaves rules not tagged [drhoda] untouched.
//
// Environment (no credentials in code or files):
//   SITE_URL            the site origin, no trailing slash
//   CF_SETUP_TOKEN      scoped setup token (revoke after setup)
//   CF_ZONE_ID, CF_ACCOUNT_ID
//   CF_PLAN             free | pro | business (default free)
// Usage: node scripts/cloudflare/setup.mjs [--apply]
import path from "node:path";
import { DESCRIPTION_PREFIX, desired } from "./config.mjs";

const API = "https://api.cloudflare.com/client/v4";

export function createClient({ token, fetchImpl = fetch }) {
  return async function cf(method, path, body) {
    const res = await fetchImpl(`${API}${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 404) return { notFound: true };
    if (!res.ok || json.success === false) {
      const msg = (json.errors || []).map((e) => `${e.code} ${e.message}`).join("; ") || res.status;
      throw new Error(`${method} ${path} failed: ${msg}`);
    }
    return json.result;
  };
}

/** Merges our rules into an existing ruleset: foreign rules are kept in place, ours replaced/appended. */
export function mergeRules(existing, ours) {
  const foreign = (existing || []).filter((r) => !String(r.description || "").startsWith(DESCRIPTION_PREFIX));
  const strip = ({ id, version, last_updated, ref, ...rest }) => rest;
  return [...foreign.map(strip), ...ours];
}

const sameRules = (a, b) => {
  const pick = (rs) => rs.filter((r) => String(r.description || "").startsWith(DESCRIPTION_PREFIX))
    .map(({ description, expression, action, action_parameters, ratelimit, enabled }) => JSON.stringify({ description, expression, action, action_parameters, ratelimit, enabled }));
  return JSON.stringify(pick(a)) === JSON.stringify(pick(b));
};

/** Computes the plan (and applies it when apply=true). Returns a list of change descriptions. */
export async function run({ env, apply = false, fetchImpl = fetch, log = console.log }) {
  for (const k of ["SITE_URL", "CF_ZONE_ID", "CF_ACCOUNT_ID"]) if (!env[k]) throw new Error(`Missing ${k}`);
  if (apply && !env.CF_SETUP_TOKEN) throw new Error("--apply requires CF_SETUP_TOKEN");
  const token = env.CF_SETUP_TOKEN || "";
  const cf = createClient({ token, fetchImpl });
  const want = desired({ siteUrl: env.SITE_URL, plan: env.CF_PLAN || "free" });
  const zone = `/zones/${env.CF_ZONE_ID}`;
  const account = `/accounts/${env.CF_ACCOUNT_ID}`;
  const changes = [];
  const change = async (label, fn) => { changes.push(label); log(`${apply ? "APPLY" : "PLAN "} ${label}`); if (apply) await fn(); };

  for (const [id, value] of Object.entries(want.zoneSettings)) {
    const cur = await cf("GET", `${zone}/settings/${id}`);
    if (cur?.notFound) { log(`SKIP  zone setting ${id} (not available on this plan)`); continue; }
    if (cur?.value !== value) await change(`zone setting ${id}: ${JSON.stringify(cur?.value)} -> ${JSON.stringify(value)}`, () => cf("PATCH", `${zone}/settings/${id}`, { value }));
  }

  const bot = await cf("GET", `${zone}/bot_management`);
  if (!bot?.notFound) {
    const diff = Object.entries(want.botManagement).filter(([k, v]) => bot?.[k] !== v);
    if (diff.length) await change(`bot management: ${diff.map(([k, v]) => `${k}=${v}`).join(", ")}`, () => cf("PUT", `${zone}/bot_management`, { ...want.botManagement }));
  }

  for (const [phase, ours] of [["http_request_cache_settings", want.cacheRules], ["http_ratelimit", want.rateLimitRules]]) {
    const cur = await cf("GET", `${zone}/rulesets/phases/${phase}/entrypoint`);
    const existing = cur?.notFound ? [] : cur?.rules || [];
    const merged = mergeRules(existing, ours);
    if (!sameRules(existing, merged)) {
      await change(`ruleset ${phase}: set ${ours.length} [drhoda] rules (keeps ${merged.length - ours.length} other rules)`, () => cf("PUT", `${zone}/rulesets/phases/${phase}/entrypoint`, { rules: merged }));
    }
  }

  const buckets = await cf("GET", `${account}/r2/buckets`);
  const have = new Set((buckets?.buckets || []).map((b) => b.name));
  for (const name of want.buckets) {
    if (!have.has(name)) await change(`R2 bucket ${name}: create`, () => cf("POST", `${account}/r2/buckets`, { name }));
  }

  const { bucket, domain } = want.mediaCustomDomain;
  const domains = have.has(bucket) ? await cf("GET", `${account}/r2/buckets/${bucket}/domains/custom`) : { domains: [] };
  if (!(domains?.domains || []).some((d) => d.domain === domain)) {
    await change(`R2 custom domain ${domain} -> ${bucket}`, () => cf("POST", `${account}/r2/buckets/${bucket}/domains/custom`, { domain, zoneId: env.CF_ZONE_ID, enabled: true, minTLS: "1.2" }));
  }

  const tf = await cf("GET", `${zone}/settings/transformations`);
  if (!tf?.notFound && tf?.value !== want.imageTransformations) {
    await change(`image transformations: ${JSON.stringify(tf?.value)} -> "on"`, () => cf("PATCH", `${zone}/settings/transformations`, { value: "on" }));
  }

  log(changes.length ? `\n${changes.length} change(s) ${apply ? "applied" : "planned (dry run; re-run with --apply)"}.` : "\nNothing to change: configuration already matches.");
  return changes;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  run({ env: process.env, apply: process.argv.includes("--apply") }).catch((e) => { console.error(e.message); process.exitCode = 1; });
}
