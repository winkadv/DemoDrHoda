import { absoluteUrl } from "@/lib/site-url";

/** AI search and training crawlers, explicitly allowed (plan 4.3, deferred decision D-9). */
export const AI_CRAWLERS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "ClaudeBot", "Claude-SearchBot", "Google-Extended", "Applebot-Extended", "Bingbot"];

export function robotsTxt(siteUrl: string): string {
  const rules = ["Allow: /", "Disallow: /admin", "Disallow: /api/"];
  return [
    ...AI_CRAWLERS.flatMap((ua) => [`User-agent: ${ua}`, ...rules, ""]),
    "User-agent: *", ...rules, "",
    `Sitemap: ${absoluteUrl(siteUrl, "/sitemap.xml")}`, "",
  ].join("\n");
}
