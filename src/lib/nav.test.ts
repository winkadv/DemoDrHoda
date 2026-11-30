import { describe, expect, it } from "vitest";
import { navHref } from "./nav";

const slugs = { plus: { ar: "elite-plus", en: "elite-plus" } };

describe("navHref (decision 6)", () => {
  it("links to dedicated pages that exist, also from the homepage", () => {
    expect(navHref({ targetType: "path", targetRef: "techniques" }, "ar", true)).toBe("/ar/techniques");
    expect(navHref({ targetType: "path", targetRef: "journal" }, "en", false)).toBe("/en/journal");
    expect(navHref({ targetType: "path", targetRef: "clinics" }, "ar", true)).toBe("/ar/clinics");
  });
  it("About, Process and Results have their own pages since v0.5 (decision 4); the quiz too", () => {
    expect(navHref({ targetType: "path", targetRef: "about" }, "ar", true)).toBe("/ar/about");
    expect(navHref({ targetType: "path", targetRef: "process" }, "en", false)).toBe("/en/process");
    expect(navHref({ targetType: "path", targetRef: "results" }, "en", true)).toBe("/en/results");
    expect(navHref({ targetType: "path", targetRef: "quiz" }, "ar", true)).toBe("/ar/techniques/which-elite-suits-me");
  });
  it("falls back to the homepage section, as a plain anchor on the homepage", () => {
    expect(navHref({ targetType: "path", targetRef: "faq-old" }, "ar", true)).toBe("#faq-old");
    expect(navHref({ targetType: "anchor", targetRef: "c1-philo" }, "ar", true)).toBe("#c1-philo");
    expect(navHref({ targetType: "anchor", targetRef: "c1-philo" }, "en", false)).toBe("/en#c1-philo");
  });
  it("resolves technique entities to their localized page", () => {
    expect(navHref({ targetType: "entity", targetRef: "technique:plus" }, "ar", true, slugs)).toBe("/ar/techniques/elite-plus");
    expect(navHref({ targetType: "entity", targetRef: "technique:missing" }, "en", true, slugs)).toBe("/en/techniques");
  });
});
