import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n/locales";
import { absoluteUrl } from "@/lib/site-url";

/**
 * Metadata for every route (plan 4.1). Canonical = this page in this language; hreflang lists only
 * the languages that exist, plus x-default ("/", which redirects by remembered/browser language).
 */
export interface MetaInput {
  siteUrl: string;
  locale: Locale;
  /** Paths of this page per language; only languages with a published translation. */
  alternates: Partial<Record<Locale, string>>;
  title: string;
  description: string;
  brand: string;
  type?: "website" | "article" | "profile";
  image?: string;
  noindex?: boolean;
  /** When false, the title is used as-is (homepage). */
  appendBrand?: boolean;
  publishedTime?: string;
  modifiedTime?: string;
}

export function buildMetadata(m: MetaInput): Metadata {
  const path = m.alternates[m.locale];
  if (!path) throw new Error(`No ${m.locale} path for "${m.title}"`);
  const canonical = absoluteUrl(m.siteUrl, path);
  const languages: Record<string, string> = {};
  for (const l of ["ar", "en"] as const) if (m.alternates[l]) languages[l] = absoluteUrl(m.siteUrl, m.alternates[l]!);
  languages["x-default"] = absoluteUrl(m.siteUrl, "/");
  const title = m.appendBrand === false ? m.title : `${m.title} | ${m.brand}`;
  const ogLocale = m.locale === "ar" ? "ar_AR" : "en_US";
  return {
    metadataBase: new URL(m.siteUrl),
    title,
    description: m.description,
    alternates: { canonical, languages },
    robots: m.noindex ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      type: m.type ?? "website",
      url: canonical,
      title,
      description: m.description,
      siteName: m.brand,
      locale: ogLocale,
      alternateLocale: Object.keys(languages).filter((l) => l !== m.locale && l !== "x-default").map((l) => (l === "ar" ? "ar_AR" : "en_US")),
      ...(m.image ? { images: [{ url: m.image }] } : {}),
      ...(m.publishedTime ? { publishedTime: m.publishedTime } : {}),
      ...(m.modifiedTime ? { modifiedTime: m.modifiedTime } : {}),
    },
    twitter: { card: "summary_large_image", title, description: m.description, ...(m.image ? { images: [m.image] } : {}) },
  };
}
