import type { Locale } from "@/lib/i18n/locales";
import { absoluteUrl } from "@/lib/site-url";
import { COUNTRY } from "./entity";

/**
 * JSON-LD graph builders (plan 4.2). Stable @ids from SITE_URL let engines join entities across
 * pages. No Product, no priced offers, no AggregateRating (self-serving reviews are ineligible).
 */
type Node = Record<string, unknown>;
const id = (site: string, frag: string) => `${absoluteUrl(site, "/")}#${frag}`;
export const ids = {
  org: (s: string) => id(s, "organization"),
  person: (s: string) => id(s, "person"),
  website: (s: string) => id(s, "website"),
  service: (s: string, key: string) => `${absoluteUrl(s, `/techniques/${key}`)}#service`,
  clinic: (s: string, key: string) => `${absoluteUrl(s, `/clinics/${key}`)}#clinic`,
};

export interface SiteGraphInput {
  siteUrl: string; locale: Locale; brand: string; personName: string; jobTitle: string; logo: string; image?: string; sameAs: string[]; telephone?: string | null;
  /** Answer-first summary of the practice (home meta description). */
  description?: string;
  /** Short bio of the person. */
  personDescription?: string;
  /** The brand/person name in the other language, so engines join both spellings to one entity. */
  alternateNames?: string[];
  /** About page path of the person (ProfilePage). */
  personPath?: string;
  /** Person-level profiles (in addition to the practice's social links). */
  personSameAs?: string[];
  knowsAbout?: string[];
  /** Cities with a clinic. */
  areaServed?: string[];
  /** Every public number, main one first (ContactPoint). */
  phones?: string[];
  /** Services in canonical order, for hasOfferCatalog. */
  services?: { slug: string; name: string }[];
  /** Verified credentials only (D-1); omitted while empty. */
  credentials?: { type: string; title: string; issuer?: string | null; year?: number | null; url?: string | null }[];
}

/** Organization, Person and WebSite nodes present on every page. */
export function siteGraph(i: SiteGraphInput): Node[] {
  const alt = i.alternateNames?.filter((n) => n && n !== i.brand) ?? [];
  const altName = alt.length ? { alternateName: alt } : {};
  const areaServed = i.areaServed?.length ? { areaServed: i.areaServed.map((name) => ({ "@type": "City", name })) } : {};
  const knowsAbout = i.knowsAbout?.length ? { knowsAbout: i.knowsAbout } : {};
  const personSameAs = [...new Set([...(i.personSameAs ?? []), ...i.sameAs])];
  return [
    {
      "@type": "MedicalBusiness",
      "@id": ids.org(i.siteUrl),
      name: i.brand,
      ...altName,
      url: absoluteUrl(i.siteUrl, "/"),
      logo: i.logo,
      ...(i.image ? { image: i.image } : {}),
      ...(i.description ? { description: i.description } : {}),
      medicalSpecialty: ["DietNutrition", "PublicHealth"],
      founder: { "@id": ids.person(i.siteUrl) },
      employee: { "@id": ids.person(i.siteUrl) },
      address: { "@type": "PostalAddress", addressCountry: COUNTRY },
      ...areaServed,
      ...knowsAbout,
      availableLanguage: ["ar", "en"],
      ...(i.services?.length
        ? { hasOfferCatalog: { "@type": "OfferCatalog", name: "Elite", itemListElement: i.services.map((x) => ({ "@type": "Offer", itemOffered: { "@id": ids.service(i.siteUrl, x.slug), name: x.name } })) } }
        : {}),
      ...(i.telephone ? { telephone: i.telephone } : {}),
      ...(i.phones?.length
        ? { contactPoint: i.phones.map((telephone) => ({ "@type": "ContactPoint", telephone, contactType: "appointments", areaServed: COUNTRY, availableLanguage: ["ar", "en"] })) }
        : {}),
      ...(i.sameAs.length ? { sameAs: i.sameAs } : {}),
    },
    // Credentials (hasCredential) are added only from verified data (deferred D-1).
    {
      "@type": "Person",
      "@id": ids.person(i.siteUrl),
      name: i.personName,
      ...altName,
      ...(i.personPath ? { url: absoluteUrl(i.siteUrl, i.personPath) } : {}),
      jobTitle: i.jobTitle,
      ...(i.personDescription ? { description: i.personDescription } : {}),
      worksFor: { "@id": ids.org(i.siteUrl) },
      ...(i.image ? { image: i.image } : {}),
      ...knowsAbout,
      knowsLanguage: ["ar", "en"],
      ...(personSameAs.length ? { sameAs: personSameAs } : {}),
      ...(i.credentials?.length
        ? {
            hasCredential: i.credentials.map((c) => ({
              "@type": "EducationalOccupationalCredential",
              name: c.title,
              credentialCategory: /diploma|دبلوم/i.test(c.title) ? "diploma" : c.type,
              ...(c.issuer ? { recognizedBy: { "@type": "Organization", name: c.issuer } } : {}),
              ...(c.year ? { dateCreated: String(c.year) } : {}),
              ...(c.url ? { url: c.url } : {}),
            })),
          }
        : {}),
    },
    {
      "@type": "WebSite",
      "@id": ids.website(i.siteUrl),
      url: absoluteUrl(i.siteUrl, "/"),
      name: i.brand,
      ...altName,
      ...(i.description ? { description: i.description } : {}),
      inLanguage: ["ar", "en"],
      publisher: { "@id": ids.org(i.siteUrl) },
      about: { "@id": ids.person(i.siteUrl) },
    },
  ];
}

/** BreadcrumbList: structured data only, never a visible breadcrumb (decision C-8). */
export function breadcrumbs(siteUrl: string, items: { name: string; path: string }[]): Node {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absoluteUrl(siteUrl, it.path) })),
  };
}

export function webPage(siteUrl: string, path: string, name: string, locale: Locale, type = "WebPage", extra: Node = {}): Node {
  return { "@type": type, "@id": `${absoluteUrl(siteUrl, path)}#webpage`, url: absoluteUrl(siteUrl, path), name, inLanguage: locale, isPartOf: { "@id": ids.website(siteUrl) }, ...extra };
}

export interface ServiceInput { siteUrl: string; key: string; slug: string; path: string; brandName: string; localName: string; description: string; serviceType: string | null; category: string; relatedKeys: string[]; healthConditions?: string[]; clinicKeys: string[]; areaServed: string[]; image?: string }

export function service(s: ServiceInput): Node {
  return {
    "@type": "Service",
    "@id": ids.service(s.siteUrl, s.slug),
    name: s.brandName,
    alternateName: s.localName,
    url: absoluteUrl(s.siteUrl, s.path),
    description: s.description,
    ...(s.serviceType ? { serviceType: s.serviceType } : {}),
    category: s.category,
    brand: { "@type": "Brand", name: "Elite" },
    provider: { "@id": ids.org(s.siteUrl) },
    areaServed: s.areaServed.map((name) => ({ "@type": "City", name })),
    availableChannel: s.clinicKeys.map((k) => ({ "@type": "ServiceChannel", serviceLocation: { "@id": ids.clinic(s.siteUrl, k) } })),
    ...(s.relatedKeys.length ? { isRelatedTo: s.relatedKeys.map((k) => ({ "@id": ids.service(s.siteUrl, k) })) } : {}),
    ...(s.healthConditions?.length ? { audience: { "@type": "PeopleAudience", healthCondition: s.healthConditions.map((name) => ({ "@type": "MedicalCondition", name })) } } : {}),
    ...(s.image ? { image: s.image } : {}),
  };
}

export interface ClinicInput {
  siteUrl: string; slug: string; path: string; name: string; description: string; mapUrl: string | null; gbpUrl: string | null; telephone: string | null; hours: { weekday: number; opensAt: string; closesAt: string }[]; serviceSlugs: string[];
  /** One NAP source per clinic (plan 5.3): city, governorate, optional street address and coordinates. */
  locality?: string; region?: string; streetAddress?: string | null; lat?: string | number | null; lng?: string | number | null; image?: string;
}
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function clinic(c: ClinicInput): Node {
  return {
    "@type": "MedicalClinic",
    "@id": ids.clinic(c.siteUrl, c.slug),
    name: c.name,
    url: absoluteUrl(c.siteUrl, c.path),
    description: c.description,
    medicalSpecialty: "DietNutrition",
    parentOrganization: { "@id": ids.org(c.siteUrl) },
    address: {
      "@type": "PostalAddress",
      ...(c.streetAddress ? { streetAddress: c.streetAddress } : {}),
      ...(c.locality ? { addressLocality: c.locality } : {}),
      ...(c.region ? { addressRegion: c.region } : {}),
      addressCountry: COUNTRY,
    },
    ...(c.lat != null && c.lng != null ? { geo: { "@type": "GeoCoordinates", latitude: Number(c.lat), longitude: Number(c.lng) } } : {}),
    ...(c.locality ? { areaServed: { "@type": "City", name: c.locality } } : {}),
    ...(c.image ? { image: c.image } : {}),
    ...(c.telephone ? { telephone: c.telephone } : {}),
    ...(c.mapUrl ? { hasMap: c.mapUrl } : {}),
    ...(c.gbpUrl ? { sameAs: [c.gbpUrl] } : {}),
    openingHoursSpecification: c.hours.map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: `https://schema.org/${DAYS[h.weekday]}`, opens: h.opensAt.slice(0, 5), closes: h.closesAt.slice(0, 5) })),
    availableService: c.serviceSlugs.map((slug) => ({ "@id": ids.service(c.siteUrl, slug) })),
  };
}

export function faqPage(siteUrl: string, path: string, locale: Locale, items: { question: string; answer: string }[]): Node {
  return {
    "@type": "FAQPage",
    "@id": `${absoluteUrl(siteUrl, path)}#faq`,
    inLanguage: locale,
    mainEntity: items.map((q) => ({ "@type": "Question", name: q.question, acceptedAnswer: { "@type": "Answer", text: q.answer } })),
  };
}

export function itemList(siteUrl: string, items: { path: string; name: string }[]): Node {
  return { "@type": "ItemList", itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, url: absoluteUrl(siteUrl, it.path), name: it.name })) };
}

export interface ArticleInput { siteUrl: string; path: string; locale: Locale; headline: string; description: string; section: string; datePublished?: string; dateModified?: string; image?: string; aboutServiceSlugs: string[] }

export function blogPosting(a: ArticleInput): Node {
  return {
    "@type": "BlogPosting",
    "@id": `${absoluteUrl(a.siteUrl, a.path)}#article`,
    headline: a.headline,
    description: a.description,
    inLanguage: a.locale,
    articleSection: a.section,
    url: absoluteUrl(a.siteUrl, a.path),
    mainEntityOfPage: { "@id": `${absoluteUrl(a.siteUrl, a.path)}#webpage` },
    author: { "@id": ids.person(a.siteUrl) },
    publisher: { "@id": ids.org(a.siteUrl) },
    ...(a.datePublished ? { datePublished: a.datePublished } : {}),
    ...(a.dateModified ? { dateModified: a.dateModified } : {}),
    ...(a.image ? { image: a.image } : {}),
    ...(a.aboutServiceSlugs.length ? { about: a.aboutServiceSlugs.map((s) => ({ "@id": ids.service(a.siteUrl, s) })) } : {}),
  };
}

/** Serialized for a <script type="application/ld+json">; "<" is escaped so content cannot close the tag. */
export function serializeGraph(nodes: Node[]): string {
  return JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");
}
