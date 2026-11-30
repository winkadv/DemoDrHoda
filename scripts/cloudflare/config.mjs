// Desired Cloudflare configuration (plan 8.8), derived only from SITE_URL and options.
// Rules managed by this project carry the DESCRIPTION_PREFIX; all other rules are left alone.

export const DESCRIPTION_PREFIX = "[drhoda]";

const YEAR = 31536000;

/** Zone settings: id → value. */
export function zoneSettings() {
  return {
    ssl: "strict",
    always_use_https: "on",
    http3: "on",
    brotli: "on",
    // These rewrite the DOM or scripts and would break parity or hydration (plan 8.8).
    rocket_loader: "off",
    email_obfuscation: "off",
    mirage: "off",
    polish: "off",
  };
}

/** Bot management: keep AI crawlers allowed and robots.txt under our control (plan 4.3). */
export function botManagement() {
  return { ai_bots_protection: "disabled", is_robots_txt_managed: false };
}

/**
 * Cache rules (phase http_request_cache_settings). Cloudflare applies every matching rule in
 * order and later rules override earlier ones, so the bypass rule must be LAST.
 */
export function cacheRules({ host, mediaHost }) {
  const path = "http.request.uri.path";
  return [
    {
      description: `${DESCRIPTION_PREFIX} static assets 1 year`,
      expression: `(http.host eq "${host}" and (starts_with(${path}, "/_next/static/") or starts_with(${path}, "/fonts/") or starts_with(${path}, "/vendor/")))`,
      action: "set_cache_settings",
      action_parameters: { cache: true, edge_ttl: { mode: "override_origin", default: YEAR }, browser_ttl: { mode: "override_origin", default: YEAR } },
      enabled: true,
    },
    {
      description: `${DESCRIPTION_PREFIX} pages respect origin, never in browser`,
      expression: `(http.host eq "${host}" and (starts_with(${path}, "/ar") or starts_with(${path}, "/en")))`,
      action: "set_cache_settings",
      action_parameters: {
        cache: true,
        edge_ttl: { mode: "respect_origin", default: 604800 },
        browser_ttl: { mode: "bypass" },
        // Query string left out of the key (no public page renders from it, Phase 8): links with
        // tracking parameters share the page's entry, so a purge by URL reaches every visitor.
        // RSC requests (?_rsc=) never reach this cache: the last rule bypasses them.
        cache_key: { custom_key: { query_string: { exclude: { all: true } } } },
      },
      enabled: true,
    },
    {
      description: `${DESCRIPTION_PREFIX} sitemaps robots llms feeds 1 hour`,
      expression: `(http.host eq "${host}" and (starts_with(${path}, "/sitemap") or ${path} eq "/robots.txt" or starts_with(${path}, "/llms") or ends_with(${path}, "/feed.xml")))`,
      action: "set_cache_settings",
      action_parameters: { cache: true, edge_ttl: { mode: "override_origin", default: 3600 } },
      enabled: true,
    },
    {
      description: `${DESCRIPTION_PREFIX} media 1 year`,
      expression: `(http.host eq "${mediaHost}")`,
      action: "set_cache_settings",
      action_parameters: { cache: true, edge_ttl: { mode: "override_origin", default: YEAR }, browser_ttl: { mode: "override_origin", default: YEAR } },
      enabled: true,
    },
    {
      // RSC navigation requests (?_rsc=<hash>) bypass the edge (Phase 8): their URLs cannot be listed
      // for a purge by URL, so cached copies would serve old content after an admin save. They are
      // answered from the origin's own page cache instead.
      description: `${DESCRIPTION_PREFIX} bypass root admin api rsc sessions drafts (must stay last)`,
      expression:
        `(http.host eq "${host}" and (${path} eq "/" or ${path} contains "/admin" or starts_with(${path}, "/api/") or ` +
        `http.request.uri.query contains "_rsc=" or http.cookie contains "hh_admin=" or http.cookie contains "__prerender_bypass"))`,
      action: "set_cache_settings",
      action_parameters: { cache: false },
      enabled: true,
    },
  ];
}

/**
 * Rate limit on POSTs to public pages (Server Actions). The Free plan only allows a 10 s period,
 * so the limit scales with the plan.
 */
export function rateLimitRules({ host, plan = "free" }) {
  const free = plan === "free";
  return [
    {
      description: `${DESCRIPTION_PREFIX} POST to public pages`,
      expression: `(http.host eq "${host}" and http.request.method eq "POST" and (starts_with(http.request.uri.path, "/ar") or starts_with(http.request.uri.path, "/en")))`,
      action: "block",
      ratelimit: {
        characteristics: ["ip.src", "cf.colo.id"],
        period: free ? 10 : 60,
        requests_per_period: free ? 10 : 20,
        mitigation_timeout: free ? 10 : 60,
      },
      enabled: true,
    },
  ];
}

export const R2_BUCKETS = ["media-public", "media-private", "backups"];

export function desired({ siteUrl, plan }) {
  const host = new URL(siteUrl).host;
  const mediaHost = `media.${host}`;
  return {
    host,
    mediaHost,
    zoneSettings: zoneSettings(),
    botManagement: botManagement(),
    cacheRules: cacheRules({ host, mediaHost }),
    rateLimitRules: rateLimitRules({ host, plan }),
    buckets: R2_BUCKETS,
    mediaCustomDomain: { bucket: "media-public", domain: mediaHost },
    imageTransformations: "on",
  };
}
