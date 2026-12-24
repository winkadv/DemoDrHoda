import "server-only";
import { notFound } from "next/navigation";
import { env } from "@/env";
import { isLocale, type Locale } from "@/lib/i18n/locales";
import { mediaSrc } from "@/lib/media-url";
import { siteGraph } from "@/lib/seo/jsonld";
import { KNOWS_ABOUT, clinicCity } from "@/lib/seo/entity";
import { routes } from "@/lib/routes";
import { liveSocials, readContacts, readMorePhones } from "@/lib/content/settings";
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
  const other: Locale = site.locale === "ar" ? "en" : "ar";
  const [person, otherPerson, home] = await Promise.all([
    c.getPerson("dr-hoda-hatem", site.locale), c.getPerson("dr-hoda-hatem", other), c.getPage("home", site.locale),
  ]);
  const chrome = site.settings.chrome as { logoId: string };
  const logo = site.media[chrome.logoId];
  // Only configured contacts reach JSON-LD (plan v0.5, decision 3).
  const socials = liveSocials(site.settings).map((s) => s.url);
  const brand = person?.name ?? "";
  const mainPhone = readContacts(site.settings).phoneE164;
  const graph = siteGraph({
    siteUrl, locale: site.locale, brand, personName: brand, jobTitle: person?.jobTitle ?? "",
    logo: logo ? mediaSrc(logo.key) : "", image: person?.imageId && site.media[person.imageId] ? mediaSrc(site.media[person.imageId]!.key) : undefined, sameAs: socials, telephone: mainPhone,
    phones: [...(mainPhone ? [mainPhone] : []), ...readMorePhones(site.settings)],
    description: home?.metaDescription ?? undefined,
    personDescription: person?.shortBio ?? undefined,
    alternateNames: otherPerson?.name ? [otherPerson.name] : [],
    personPath: routes.about(site.locale),
    personSameAs: person?.sameAs ?? [],
    knowsAbout: KNOWS_ABOUT[site.locale],
    areaServed: [...new Set(site.clinics.map((x) => clinicCity(x.name)))],
    services: site.techniques.map((x) => ({ slug: x.slug, name: x.brandName })),
    credentials: (person?.credentials ?? []).map((cr) => ({ type: cr.type, title: cr.title[site.locale], issuer: cr.issuer?.[site.locale], year: cr.year, url: cr.url })),
  });
  return { siteUrl, brand, person, graph };
}
