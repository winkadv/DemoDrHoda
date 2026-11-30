import type { Locale } from "@/lib/i18n/locales";
import { absoluteUrl } from "@/lib/site-url";

/** One logical page: its path per language (only languages that exist), plus lastmod. */
export interface SitemapEntry { alternates: Partial<Record<Locale, string>>; lastmod?: string }

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * sitemap.xml with xhtml:link hreflang alternates (ar, en, x-default) on every <url>, one <url>
 * per language version, as Google requires reciprocal annotations (plan 4.3).
 */
export function buildSitemapXml(siteUrl: string, entries: SitemapEntry[]): string {
  const urls: string[] = [];
  for (const e of entries) {
    const langs = (["ar", "en"] as const).filter((l) => e.alternates[l]);
    const links = [
      ...langs.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(absoluteUrl(siteUrl, e.alternates[l]!))}"/>`),
      `<xhtml:link rel="alternate" hreflang="x-default" href="${esc(absoluteUrl(siteUrl, "/"))}"/>`,
    ].join("");
    const lastmod = e.lastmod && !Number.isNaN(Date.parse(e.lastmod)) ? `<lastmod>${new Date(e.lastmod).toISOString()}</lastmod>` : "";
    for (const l of langs) urls.push(`<url><loc>${esc(absoluteUrl(siteUrl, e.alternates[l]!))}</loc>${lastmod}${links}</url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
}
