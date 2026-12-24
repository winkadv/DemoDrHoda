import { describe, expect, it } from "vitest";
import { clinic, siteGraph } from "./jsonld";
import { buildLlmsTxt, type LlmsLocale } from "./llms";
import { AI_RETRIEVAL_CRAWLERS, robotsTxt } from "./robots";
import { clinicCity } from "./entity";
import { contactsInputSchema, displayPhone, readMorePhones } from "@/lib/content/settings";

const SITE = "https://example.com";

describe("entity graph for GEO (plan 5.3)", () => {
  const g = siteGraph({
    siteUrl: SITE, locale: "en", brand: "Dr. Hoda Hatem", personName: "Dr. Hoda Hatem", jobTitle: "J", logo: "l.png", sameAs: ["https://instagram.com/x"],
    alternateNames: ["د. هدى حاتم", "Dr. Hoda Hatem"], personPath: "/en/about", personSameAs: ["https://instagram.com/x"], knowsAbout: ["Clinical nutrition"],
    areaServed: ["Tanta"], services: [{ slug: "elite-plus", name: "Elite Plus" }], description: "d",
  });
  it("joins both language names to one entity and links services, places and topics", () => {
    const [org, person, site] = g;
    expect(org!.alternateName).toEqual(["د. هدى حاتم"]);
    expect(person!.url).toBe(`${SITE}/en/about`);
    expect(person!.sameAs).toEqual(["https://instagram.com/x"]);
    expect(org!.areaServed).toEqual([{ "@type": "City", name: "Tanta" }]);
    expect(JSON.stringify(org!.hasOfferCatalog)).toContain(`${SITE}/techniques/elite-plus#service`);
    expect(site!.about).toEqual({ "@id": `${SITE}/#person` });
    expect(person).not.toHaveProperty("hasCredential");
  });
  it("adds hasCredential only from verified credential rows (D-1)", () => {
    const p = siteGraph({ siteUrl: SITE, locale: "en", brand: "B", personName: "P", jobTitle: "J", logo: "", sameAs: [], credentials: [{ type: "degree", title: "MSc Nutrition", issuer: "Univ", year: 2010 }] })[1]!;
    expect(p.hasCredential).toEqual([{ "@type": "EducationalOccupationalCredential", name: "MSc Nutrition", credentialCategory: "degree", recognizedBy: { "@type": "Organization", name: "Univ" }, dateCreated: "2010" }]);
  });
  it("clinic has a postal address in Egypt and geo only when coordinates exist", () => {
    const c = clinic({ siteUrl: SITE, slug: "tanta", path: "/en/clinics/tanta", name: "Tanta", description: "", mapUrl: null, gbpUrl: null, telephone: null, hours: [], serviceSlugs: [], locality: clinicCity("Tanta"), region: "Gharbia" });
    expect(c.address).toEqual({ "@type": "PostalAddress", addressLocality: "Tanta", addressRegion: "Gharbia", addressCountry: "EG" });
    expect(c).not.toHaveProperty("geo");
    expect(clinicCity("القاهرة، سي إم سي مول")).toBe("القاهرة");
  });
});

describe("robots for AI answer engines (D-9)", () => {
  it("allows every retrieval bot and points to llms.txt", () => {
    const txt = robotsTxt(SITE);
    for (const ua of AI_RETRIEVAL_CRAWLERS) expect(txt).toContain(`User-agent: ${ua}\nAllow: /`);
    expect(txt).toContain(`${SITE}/llms.txt`);
  });
});

describe("llms.txt (plan 4.3)", () => {
  const loc = (ar: boolean): LlmsLocale => ({
    personName: ar ? "د. هدى حاتم" : "Dr. Hoda Hatem", jobTitle: "Nutrition specialist. Creator of Elite.", bio: "Bio", summary: "Summary", disclaimer: "Results vary",
    techniques: [{ slug: "elite-plus", path: `/${ar ? "ar" : "en"}/techniques/elite-plus`, brandName: "Elite Plus", name: ar ? "إيليت بلس" : "Elite Plus", tag: "Waist", summary: "Plus summary", description: "Plus description", bestSuitedFor: "Waist", goal: "Goal", bullets: ["Bring records."] }],
    clinics: [{ path: `/${ar ? "ar" : "en"}/clinics/tanta`, name: ar ? "طنطا" : "Tanta", region: "Gharbia", days: "Sunday", hours: "From 2:00 PM" }],
    pages: [{ title: "Book", path: `/${ar ? "ar" : "en"}/book` }],
    faqs: [{ question: "Q?", answer: "A." }],
  });
  const input = { siteUrl: SITE, updated: "2026-12-22", ar: loc(true), en: loc(false) };
  it("starts with the entity name and lists techniques and clinics with absolute URLs", () => {
    const txt = buildLlmsTxt(input);
    expect(txt.startsWith("# Dr. Hoda Hatem (د. هدى حاتم)\n\n> Summary.")).toBe(true);
    expect(txt).toContain(`[Elite Plus: Waist](${SITE}/en/techniques/elite-plus)`);
    expect(txt).toContain(`[طنطا](${SITE}/ar/clinics/tanta)`);
    expect(txt).toContain(`- Booking: ${SITE}/en/book`);
    expect(txt).toContain(`${SITE}/llms-full.txt`);
    expect(txt).not.toContain("Q?");
  });
  it("lists phones, addresses and official profiles", () => {
    const en = loc(false);
    en.clinics[0] = { ...en.clinics[0]!, address: "13 Main St", phone: "+20403000000" };
    const txt = buildLlmsTxt({ ...input, en, phones: ["+201000000000"], profiles: [{ name: "Instagram", url: "https://example.com/ig" }] });
    expect(txt).toContain("- Phone: +201000000000");
    expect(txt).toContain("Instagram https://example.com/ig");
    expect(txt).toContain("Address: 13 Main St. Phone: +20403000000.");
  });
  it("full version carries descriptions and FAQ answers in both languages", () => {
    const txt = buildLlmsTxt(input, true);
    expect(txt).toContain("Plus description");
    expect(txt).toContain("### Q?\n\nA.");
    expect(txt).toContain("# العربية");
    expect(txt).not.toContain("llms-full.txt)");
  });
});

describe("extra phone numbers", () => {
  it("parses one per line, rejects bad ones, and formats for display", () => {
    const base = { phone: "", whatsapp: "", socials: [] };
    expect(contactsInputSchema.parse({ ...base, morePhones: "01000000001\n0403000000" }).morePhones).toEqual(["+201000000001", "+20403000000"]);
    expect(contactsInputSchema.safeParse({ ...base, morePhones: "123" }).success).toBe(false);
    expect(readMorePhones({ contacts: { morePhones: ["+201000000001", "bad"] } })).toEqual(["+201000000001"]);
    expect(displayPhone("+201000000001")).toBe("0100 000 0001");
    expect(displayPhone("+20403000000")).toBe("040 300 0000");
  });
});
