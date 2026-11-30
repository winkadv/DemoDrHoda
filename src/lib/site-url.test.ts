import { describe, expect, it } from "vitest";
import { absoluteUrl, mediaOrigin } from "./site-url";

describe("absoluteUrl", () => {
  it.each(["https://hodahatem.com", "https://drhodahatem.com"])("builds URLs from %s only", (site) => {
    expect(absoluteUrl(site, "/ar/techniques/elite-plus")).toBe(`${site}/ar/techniques/elite-plus`);
    expect(absoluteUrl(site, "/")).toBe(`${site}/`);
  });
  it("rejects relative paths", () => {
    expect(() => absoluteUrl("https://x.com", "ar")).toThrow();
  });
});

describe("mediaOrigin", () => {
  it("derives media.<host> from SITE_URL", () => {
    expect(mediaOrigin("https://drhodahatem.com")).toBe("https://media.drhodahatem.com");
  });
  it("prefers MEDIA_URL when set", () => {
    expect(mediaOrigin("https://drhodahatem.com", "https://cdn.example.com")).toBe("https://cdn.example.com");
  });
});
