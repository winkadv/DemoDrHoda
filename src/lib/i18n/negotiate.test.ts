import { describe, expect, it } from "vitest";
import { negotiateLocale } from "./negotiate";

describe("negotiateLocale (plan 3.1: cookie, then browser, then Arabic)", () => {
  it("the remembered cookie wins over the browser language", () => {
    expect(negotiateLocale("en", "ar-EG,ar;q=0.9")).toBe("en");
    expect(negotiateLocale("ar", "en-US,en;q=0.9")).toBe("ar");
  });
  it("ignores an invalid cookie", () => {
    expect(negotiateLocale("fr", "en-US")).toBe("en");
  });
  it.each([
    ["ar-EG,ar;q=0.9,en;q=0.8", "ar"],
    ["en-US,en;q=0.9", "en"],
    ["en;q=0.2, ar;q=0.9", "ar"],
    ["de-DE,en;q=0.5", "en"],
    ["fr-FR", "ar"],
    ["", "ar"],
    ["en;q=0", "ar"],
  ])("Accept-Language %j → %s", (header, expected) => {
    expect(negotiateLocale(undefined, header)).toBe(expected);
  });
  it("falls back to Arabic without any signal", () => {
    expect(negotiateLocale(undefined, null)).toBe("ar");
  });
});
