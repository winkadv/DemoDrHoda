import { describe, expect, it } from "vitest";
import { buildMetadata } from "./metadata";
import { blogPosting, breadcrumbs, clinic, faqPage, ids, serializeGraph, service, siteGraph } from "./jsonld";
import { buildSitemapXml } from "./sitemap";
import { robotsTxt } from "./robots";

const SITE = "https://example.com";

describe("buildMetadata (plan 4.1)", () => {
  const base = { siteUrl: SITE, brand: "Dr. Hoda Hatem", title: "Elite Plus", description: "d" };
  it("uses the own-language canonical and ar/en/x-default hreflang", () => {
    const m = buildMetadata({ ...base, locale: "ar", alternates: { ar: "/ar/techniques/elite-plus", en: "/en/techniques/elite-plus" } });
    expect(m.alternates?.canonical).toBe(`${SITE}/ar/techniques/elite-plus`);
    expect(m.alternates?.languages).toEqual({ ar: `${SITE}/ar/techniques/elite-plus`, en: `${SITE}/en/techniques/elite-plus`, "x-default": `${SITE}/` });
    expect(m.title).toBe("Elite Plus | Dr. Hoda Hatem");
    expect(m.openGraph).toMatchObject({ locale: "ar_AR", alternateLocale: ["en_US"], url: `${SITE}/ar/techniques/elite-plus` });
  });
  it("omits a language that has no translation", () => {
    const m = buildMetadata({ ...base, locale: "en", alternates: { en: "/en/journal/x" } });
    expect(Object.keys(m.alternates!.languages!)).toEqual(["en", "x-default"]);
  });
  it("noindex is honored and the homepage title has no brand suffix", () => {
    const m = buildMetadata({ ...base, locale: "en", alternates: { en: "/en" }, noindex: true, appendBrand: false });
    expect(m.robots).toEqual({ index: false, follow: true });
    expect(m.title).toBe("Elite Plus");
  });
  it("throws when the current language has no path", () => {
    expect(() => buildMetadata({ ...base, locale: "ar", alternates: { en: "/en" } })).toThrow();
  });
});

describe("JSON-LD (plan 4.2)", () => {
  it("site graph uses stable ids and no credentials until verified", () => {
    const g = siteGraph({ siteUrl: SITE, locale: "ar", brand: "B", personName: "P", jobTitle: "J", logo: "l.png", sameAs: [] });
    expect(g.map((n) => n["@type"])).toEqual(["MedicalBusiness", "Person", "WebSite"]);
    expect(g[1]).not.toHaveProperty("hasCredential");
    expect(g[1]).not.toHaveProperty("alumniOf");
    expect(g[0]!["@id"]).toBe(`${SITE}/#organization`);
  });
  it("technique Service: language-neutral id, Arabic alternateName, relations, never Product or ratings", () => {
    const s = service({ siteUrl: SITE, key: "plus", slug: "elite-plus", path: "/ar/techniques/elite-plus", brandName: "Elite Plus", localName: "إيليت بلس", description: "x", serviceType: "Advanced", category: "Advanced", relatedKeys: ["elite-shot"], clinicKeys: ["tanta"], areaServed: ["Tanta"] });
    expect(s["@id"]).toBe(`${SITE}/techniques/elite-plus#service`);
    expect(s.alternateName).toBe("إيليت بلس");
    expect(s.isRelatedTo).toEqual([{ "@id": ids.service(SITE, "elite-shot") }]);
    const json = JSON.stringify(s);
    expect(json).not.toMatch(/Product|AggregateRating|"offers"/);
  });
  it("Elite Less lists health conditions in its audience", () => {
    const s = service({ siteUrl: SITE, key: "less", slug: "elite-less", path: "/en/techniques/elite-less", brandName: "Elite Less", localName: "x", description: "x", serviceType: null, category: "c", relatedKeys: [], healthConditions: ["Heart disease", "Blood pressure", "Diabetes"], clinicKeys: [], areaServed: [] });
    expect(s.audience).toMatchObject({ "@type": "PeopleAudience", healthCondition: [{ name: "Heart disease" }, { name: "Blood pressure" }, { name: "Diabetes" }] });
  });
  it("clinic opening hours come from the schedule", () => {
    const n = clinic({ siteUrl: SITE, slug: "tanta", path: "/en/clinics", name: "Tanta", description: "d", mapUrl: null, gbpUrl: "https://g.page/x", telephone: null, hours: [{ weekday: 0, opensAt: "14:00:00", closesAt: "22:00:00" }], serviceSlugs: ["elite-shot"] });
    expect(n.openingHoursSpecification).toEqual([{ "@type": "OpeningHoursSpecification", dayOfWeek: "https://schema.org/Sunday", opens: "14:00", closes: "22:00" }]);
    expect(n.sameAs).toEqual(["https://g.page/x"]);
  });
  it("breadcrumbs, FAQ and article nodes are well formed", () => {
    expect(breadcrumbs(SITE, [{ name: "Home", path: "/ar" }, { name: "T", path: "/ar/techniques" }])).toMatchObject({ "@type": "BreadcrumbList", itemListElement: [{ position: 1, item: `${SITE}/ar` }, { position: 2 }] });
    expect(faqPage(SITE, "/ar/faq", "ar", [{ question: "q", answer: "a" }]).mainEntity).toEqual([{ "@type": "Question", name: "q", acceptedAnswer: { "@type": "Answer", text: "a" } }]);
    expect(blogPosting({ siteUrl: SITE, path: "/en/journal/a", locale: "en", headline: "h", description: "d", section: "s", aboutServiceSlugs: [] })).toMatchObject({ author: { "@id": ids.person(SITE) } });
  });
  it("serialization escapes < so content cannot close the script tag", () => {
    const out = serializeGraph([{ name: "</script><script>alert(1)</script>" }]);
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out)["@graph"][0].name).toBe("</script><script>alert(1)</script>");
  });
});

describe("sitemap and robots (plan 4.3)", () => {
  it("every language version is listed with reciprocal hreflang and x-default", () => {
    const xml = buildSitemapXml(SITE, [{ alternates: { ar: "/ar/techniques/elite-plus", en: "/en/techniques/elite-plus" } }, { alternates: { en: "/en/journal/only-en" } }]);
    expect(xml.match(/<url>/g)).toHaveLength(3);
    expect(xml).toContain(`<loc>${SITE}/ar/techniques/elite-plus</loc>`);
    expect(xml).toContain(`hreflang="en" href="${SITE}/en/techniques/elite-plus"`);
    expect(xml).toContain(`hreflang="x-default" href="${SITE}/"`);
    expect(xml).not.toContain(`hreflang="ar" href="${SITE}/ar/journal`);
  });
  it("robots allows crawlers, AI bots included, blocks admin and api, and points to the sitemap", () => {
    const txt = robotsTxt(SITE);
    expect(txt).toContain("User-agent: GPTBot\nAllow: /");
    expect(txt).toContain("User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/");
    expect(txt).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });
});
