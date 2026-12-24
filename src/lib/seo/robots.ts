import { absoluteUrl } from "@/lib/site-url";

/**
 * Search, AI answer-engine and AI training crawlers, explicitly allowed (plan 4.3, deferred decision
 * D-9: default-open). Retrieval and user-triggered fetchers are listed separately from training bots so
 * that a later "search yes, training no" split (block only the training group) never loses citations.
 */
export const SEARCH_CRAWLERS = ["Googlebot", "Bingbot", "Applebot", "DuckDuckBot", "YandexBot"];
/** Fetch pages to cite them in AI answers (search indexes and user-triggered browsing). */
export const AI_RETRIEVAL_CRAWLERS = ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "DuckAssistBot", "MistralAI-User"];
/** Model training / AI product opt-outs. Google-Extended does not affect AI Overviews. */
export const AI_TRAINING_CRAWLERS = ["GPTBot", "ClaudeBot", "anthropic-ai", "Google-Extended", "Applebot-Extended", "meta-externalagent", "Amazonbot", "CCBot"];
export const AI_CRAWLERS = [...AI_RETRIEVAL_CRAWLERS, ...AI_TRAINING_CRAWLERS];

export function robotsTxt(siteUrl: string): string {
  const rules = ["Allow: /", "Disallow: /admin", "Disallow: /api/"];
  return [
    `# AI answer engines: a plain-text guide to this site is at ${absoluteUrl(siteUrl, "/llms.txt")}`, "",
    ...[...SEARCH_CRAWLERS, ...AI_CRAWLERS].flatMap((ua) => [`User-agent: ${ua}`, ...rules, ""]),
    "User-agent: *", ...rules, "",
    `Sitemap: ${absoluteUrl(siteUrl, "/sitemap.xml")}`, "",
  ].join("\n");
}
