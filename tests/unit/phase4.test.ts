import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RateLimiter, HOUR } from "@/server/rate-limit";
import { invalidationFor } from "@/server/revalidate/graph";
import { makeIcs } from "@/lib/booking-engine";
import { routes } from "@/lib/routes";
import { WhatsAppFab } from "@/components/layout/WhatsAppFab";
import type { SiteData } from "@/server/content/site";

describe("RateLimiter (sliding window)", () => {
  it("allows `limit` recorded hits per window, then frees up as hits age out", () => {
    const l = new RateLimiter();
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) { expect(l.check("ip", 5, HOUR, t0 + i)).toBe(true); l.record("ip", t0 + i); }
    expect(l.check("ip", 5, HOUR, t0 + 10)).toBe(false);
    expect(l.check("other", 5, HOUR, t0 + 10)).toBe(true);
    expect(l.check("ip", 5, HOUR, t0 + HOUR + 1)).toBe(true);
  });
  it("checking does not count", () => {
    const l = new RateLimiter();
    for (let i = 0; i < 10; i++) expect(l.check("k", 1, HOUR, i)).toBe(true);
  });
});

describe("invalidation graph additions (v0.5)", () => {
  it("homepage section edits refresh the pages that reuse them", () => {
    const { paths } = invalidationFor({ type: "section", pageKey: "home" });
    for (const p of ["/ar", "/en", "/ar/about", "/en/process", "/en/results", "/ar/techniques/compare", "/en/techniques/which-elite-suits-me"]) expect(paths).toContain(p);
  });
  it("before/after images refresh home, results, the menu on every page and the sitemap", () => {
    const r = invalidationFor({ type: "results" });
    expect(r.tags).toEqual(expect.arrayContaining(["results", "media", "sitemap"]));
    expect(r.paths).toEqual(expect.arrayContaining(["/*", "/ar", "/ar/results"]));
  });
  it("testimonials refresh home, results and the sitemap; process refreshes home and /process", () => {
    const tm = invalidationFor({ type: "testimonials" });
    expect(tm.tags).toEqual(expect.arrayContaining(["testimonials", "sitemap"]));
    expect(tm.paths).toEqual(expect.arrayContaining(["/ar", "/en/results"]));
    expect(invalidationFor({ type: "process" }).paths).toEqual(["/ar", "/ar/process", "/en", "/en/process"]);
    expect(invalidationFor({ type: "redirects" })).toEqual({ tags: ["redirects"], paths: [] });
  });
  it("contacts are settings: site-wide refresh", () => {
    expect(invalidationFor({ type: "settings" })).toEqual({ tags: ["settings"], paths: ["/*"] });
  });
});

describe("calendar file", () => {
  it("carries the reference and the contact number only when given", () => {
    const base = { ref: "HH-TA-7K3Q9", date: "2026-10-18", summary: "Consultation, Tanta", location: "Tanta", stamp: new Date("2026-10-14T08:00:00Z") };
    expect(makeIcs(base)).not.toContain("DESCRIPTION");
    const withPhone = makeIcs({ ...base, description: "Reference HH-TA-7K3Q9\n+201201234567" });
    expect(withPhone).toContain("DESCRIPTION:Reference HH-TA-7K3Q9\\n+201201234567");
    expect(withPhone).toContain("DTSTART;VALUE=DATE:20261018");
  });
});

describe("results pages (v0.5 decision 4, indexable since v0.6)", () => {
  it("have numbered pages like the journal", () => {
    expect(routes.results("ar")).toBe("/ar/results");
    expect(routes.results("en", 2)).toBe("/en/results/page/2");
  });
});

describe("WhatsApp button (v0.5 decision 3)", () => {
  const site = (whatsappE164: string | null) => ({ settings: { contacts: { whatsappE164, phoneE164: null }, chrome: { whatsappFabLabel: "WhatsApp" } } }) as unknown as SiteData;
  it("is not rendered without a number", () => {
    expect(WhatsAppFab({ site: site(null) })).toBeNull();
  });
  it("links to the configured number", () => {
    expect(renderToStaticMarkup(WhatsAppFab({ site: site("+201001112222") })!)).toContain('href="https://wa.me/201001112222"');
  });
});
