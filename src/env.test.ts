import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

describe("parseEnv", () => {
  it("accepts a valid environment", () => {
    expect(parseEnv({ SITE_URL: "https://drhodahatem.com" }).SITE_URL).toBe("https://drhodahatem.com");
  });
  it("requires SITE_URL", () => {
    expect(() => parseEnv({})).toThrow(/SITE_URL/);
  });
  it("rejects a trailing slash or a path in SITE_URL", () => {
    expect(() => parseEnv({ SITE_URL: "https://drhodahatem.com/" })).toThrow(/slash/);
    expect(() => parseEnv({ SITE_URL: "https://drhodahatem.com/ar" })).toThrow(/without a path/);
  });
  it("allows a path in MEDIA_URL (local S3 bucket) but not a trailing slash", () => {
    expect(parseEnv({ SITE_URL: "https://x.com", MEDIA_URL: "http://localhost:9090/media-public" }).MEDIA_URL).toBe("http://localhost:9090/media-public");
    expect(() => parseEnv({ SITE_URL: "https://x.com", MEDIA_URL: "https://media.x.com/" })).toThrow(/MEDIA_URL/);
  });
  it("rejects a short AUTH_SECRET", () => {
    expect(() => parseEnv({ SITE_URL: "https://x.com", AUTH_SECRET: "short" })).toThrow(/AUTH_SECRET/);
  });
});
