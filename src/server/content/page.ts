import "server-only";
import { notFound } from "next/navigation";
import { env } from "@/env";
import { isLocale, type Locale } from "@/lib/i18n/locales";
import { mediaSrc } from "@/lib/media-url";
import { siteGraph } from "@/lib/seo/jsonld";
import { liveSocials, readContacts } from "@/lib/content/settings";
import * as c from "./cached";
import type { SiteData } from "./site";

export async function localeFrom(params: Promise<{ locale: string }>): Promise<Locale> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return locale;
}

/** Brand, person and the site-wide JSON-LD nodes (organization, person, website). */
export async function seoContext(site: SiteData) {
  const siteUrl = env().SITE_URL;
  const person = await c.getPerson("dr-hoda-hatem", site.locale);
  const chrome = site.settings.chrome as { logoId: string };
  const logo = site.media[chrome.logoId];
  // Only configured contacts reach JSON-LD (plan v0.5, decision 3).
  const socials = liveSocials(site.settings).map((s) => s.url);
  const brand = person?.name ?? "";
  const graph = siteGraph({
    siteUrl, locale: site.locale, brand, personName: brand, jobTitle: person?.jobTitle ?? "",
    logo: logo ? mediaSrc(logo.key) : "", image: person?.imageId && site.media[person.imageId] ? mediaSrc(site.media[person.imageId]!.key) : undefined, sameAs: socials, telephone: readContacts(site.settings).phoneE164,
  });
  return { siteUrl, brand, person, graph };
}

