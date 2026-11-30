/**
 * Cloudflare cache purge after admin saves (plan 8.8 "Purging", Phase 8). Called after the Next.js
 * tags are invalidated, with the affected paths from the invalidation graph (both locales). Purge
 * by URL works on every plan (30 URLs per request); "/*" (menus, media: every page) purges the
 * whole zone. Without CF_ZONE_ID and CF_PURGE_TOKEN (local, before launch) it does nothing.
 * The token may only purge this zone (plan 8.8 least privilege). Never throws: a failed purge is
 * logged and the save still succeeds; pages then refresh when their edge entry expires (1 day).
 */
export interface PurgeConfig { zoneId: string; token: string; siteUrl: string }
export type PurgeBody = { purge_everything: true } | { files: string[] };
export interface PurgeResult { ok: boolean; skipped?: true; requests: number; error?: string }

export const URLS_PER_REQUEST = 30;

export function purgeConfigFromEnv(env: Record<string, string | undefined> = process.env): PurgeConfig | null {
  const { CF_ZONE_ID: zoneId, CF_PURGE_TOKEN: token, SITE_URL: siteUrl } = env;
  return zoneId && token && siteUrl ? { zoneId, token, siteUrl } : null;
}

/** Request bodies for a list of site paths: absolute URLs on SITE_URL, deduplicated, in batches. */
export function purgeBodies(paths: string[], siteUrl: string): PurgeBody[] {
  if (paths.includes("/*")) return [{ purge_everything: true }];
  const urls = [...new Set(paths.map((p) => new URL(p, siteUrl).href))];
  const out: PurgeBody[] = [];
  for (let i = 0; i < urls.length; i += URLS_PER_REQUEST) out.push({ files: urls.slice(i, i + URLS_PER_REQUEST) });
  return out;
}

export async function purgeCloudflare(paths: string[], cfg: PurgeConfig | null = purgeConfigFromEnv(), fetchImpl: typeof fetch = fetch): Promise<PurgeResult> {
  if (!cfg) return { ok: true, skipped: true, requests: 0 };
  const bodies = purgeBodies(paths, cfg.siteUrl);
  let requests = 0;
  for (const body of bodies) {
    // One retry for rate limits and Cloudflare-side errors; each attempt times out after 5 s.
    for (let attempt = 0; ; attempt++) {
      requests++;
      try {
        const res = await fetchImpl(`https://api.cloudflare.com/client/v4/zones/${cfg.zoneId}/purge_cache`, {
          method: "POST",
          headers: { authorization: `Bearer ${cfg.token}`, "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(5000),
        });
        const json = (await res.json().catch(() => ({}))) as { success?: boolean; errors?: { message?: string }[] };
        if (res.ok && json.success) break;
        if (attempt === 0 && (res.status === 429 || res.status >= 500)) { await new Promise((r) => setTimeout(r, 1000)); continue; }
        const error = `Cloudflare purge failed (${res.status}): ${json.errors?.map((e) => e.message).join("; ") ?? "no details"}`;
        console.error(error);
        return { ok: false, requests, error };
      } catch (e) {
        if (attempt === 0) continue;
        const error = `Cloudflare purge failed: ${(e as Error).message}`;
        console.error(error);
        return { ok: false, requests, error };
      }
    }
  }
  return { ok: true, requests };
}
