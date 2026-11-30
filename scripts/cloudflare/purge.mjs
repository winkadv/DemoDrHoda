// Purges the whole Cloudflare zone cache (plan 8.3 step 5): run on every deploy, once the new
// container is healthy, then run warmup.mjs so the first visitors get cached pages. Static assets
// have content-hashed or versioned names, so purging them only costs one refetch each.
// Needs CF_ZONE_ID and CF_PURGE_TOKEN (purge-only token, plan 8.8). Without them it exits quietly.
// Usage: node --env-file-if-exists=.env scripts/cloudflare/purge.mjs
const { CF_ZONE_ID: zone, CF_PURGE_TOKEN: token } = process.env;
if (!zone || !token) {
  console.log("CF_ZONE_ID / CF_PURGE_TOKEN not set: nothing purged.");
  process.exit(0);
}
const res = await fetch(`https://api.cloudflare.com/client/v4/zones/${zone}/purge_cache`, {
  method: "POST",
  headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
  body: JSON.stringify({ purge_everything: true }),
  signal: AbortSignal.timeout(15000),
});
const json = await res.json().catch(() => ({}));
if (!res.ok || !json.success) {
  console.error(`Purge failed (${res.status}):`, json.errors ?? json);
  process.exit(1);
}
console.log("Cloudflare cache purged.");
