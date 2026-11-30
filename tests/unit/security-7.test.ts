import { describe, expect, it } from "vitest";
import { adminCsp, newNonce, publicCsp } from "@/lib/security/csp";
import { DEFAULT_IP_HEADER, pickClientIp } from "@/lib/security/client-ip";
import config from "../../next.config";

const parse = (csp: string) => Object.fromEntries(csp.split("; ").map((d) => { const [k, ...v] = d.split(" "); return [k, v]; }));

describe("Content Security Policy (Phase 7)", () => {
  it("public pages: own scripts only (inline allowed for cached pages), no frames, no plugins, media host allowed for images", () => {
    const p = parse(publicCsp({ siteUrl: "https://drhodahatem.com", mediaUrl: "https://media.drhodahatem.com" }));
    expect(p["script-src"]).toEqual(["'self'", "'unsafe-inline'"]);
    expect(p["frame-ancestors"]).toEqual(["'self'"]);
    expect(p["object-src"]).toEqual(["'none'"]);
    expect(p["img-src"]).toContain("https://media.drhodahatem.com");
    expect(p["connect-src"]).toEqual(["'self'"]);
    expect(p["form-action"]).toEqual(["'self'"]);
    expect(p).toHaveProperty("upgrade-insecure-requests");
    expect(publicCsp({ siteUrl: "http://localhost:3100" })).not.toContain("upgrade-insecure-requests");
  });
  it("admin: per-request nonce with strict-dynamic, no unsafe-inline scripts, no base tag", () => {
    const nonce = newNonce();
    const a = parse(adminCsp({ siteUrl: "https://x.example", nonce }));
    expect(a["script-src"]).toEqual(["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"]);
    expect(a["base-uri"]).toEqual(["'none'"]);
    expect(newNonce()).not.toBe(nonce);
    expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
  });
  it("no policy ever allows eval in production", () => {
    expect(publicCsp({ siteUrl: "https://x.example" })).not.toContain("unsafe-eval");
    expect(adminCsp({ siteUrl: "https://x.example", nonce: "n" })).not.toContain("unsafe-eval");
  });
});

describe("security headers (next.config)", () => {
  it("every response carries the fixed headers", async () => {
    const rules = await config.headers!();
    const all = rules.find((r) => r.source === "/:path*")!;
    const h = Object.fromEntries(all.headers.map((x) => [x.key, x.value]));
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["Strict-Transport-Security"]).toMatch(/max-age=31536000/);
    expect(h["Permissions-Policy"]).toMatch(/camera=\(\)/);
    expect(h["Cross-Origin-Opener-Policy"]).toBe("same-origin");
    expect(config.poweredByHeader).toBe(false);
  });
});

describe("client IP (only the configured header is trusted)", () => {
  const headers = (h: Record<string, string>) => (n: string) => h[n] ?? null;
  it("default reads x-real-ip and ignores a forged cf-connecting-ip", () => {
    expect(DEFAULT_IP_HEADER).toBe("x-real-ip");
    expect(pickClientIp(headers({ "x-real-ip": "203.0.113.5", "cf-connecting-ip": "1.2.3.4" }))).toBe("203.0.113.5");
  });
  it("behind Cloudflare reads cf-connecting-ip only", () => {
    expect(pickClientIp(headers({ "cf-connecting-ip": "198.51.100.7", "x-real-ip": "10.0.0.1" }), "cf-connecting-ip")).toBe("198.51.100.7");
  });
  it("rejects values that are not IP-shaped", () => {
    expect(pickClientIp(headers({ "x-real-ip": "<script>" }))).toBe("0.0.0.0");
    expect(pickClientIp(headers({}))).toBe("0.0.0.0");
    expect(pickClientIp(headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }), "x-forwarded-for")).toBe("203.0.113.9");
  });
});
