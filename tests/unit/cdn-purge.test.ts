import { describe, expect, it, vi } from "vitest";
import { purgeBodies, purgeCloudflare, purgeConfigFromEnv, URLS_PER_REQUEST } from "@/server/cdn/purge";
import { invalidationFor } from "@/server/revalidate/graph";

/** Phase 8 (plan 8.8 "Purging"): Cloudflare purge after admin saves. */
const cfg = { zoneId: "zone123", token: "tok", siteUrl: "https://hodahatem.example" };
const ok = () => new Response(JSON.stringify({ success: true }), { status: 200 });

describe("Cloudflare purge", () => {
  it("does nothing without credentials (local development, before launch)", async () => {
    const f = vi.fn();
    expect(purgeConfigFromEnv({ SITE_URL: "https://x.example" })).toBeNull();
    expect(await purgeCloudflare(["/ar"], null, f)).toEqual({ ok: true, skipped: true, requests: 0 });
    expect(f).not.toHaveBeenCalled();
  });

  it("purges the clinic pages of both languages as absolute SITE_URL URLs", () => {
    const inv = invalidationFor({ type: "clinic", key: "tanta", slugs: { ar: "tanta", en: "tanta" } });
    const [body, ...rest] = purgeBodies(inv.paths, cfg.siteUrl);
    expect(rest).toEqual([]);
    const files = (body as { files: string[] }).files;
    expect(files).toEqual(expect.arrayContaining(["https://hodahatem.example/ar/clinics/tanta", "https://hodahatem.example/en/clinics/tanta", "https://hodahatem.example/ar", "https://hodahatem.example/en", "https://hodahatem.example/sitemap.xml"]));
    expect(files.every((u) => u.startsWith("https://hodahatem.example/"))).toBe(true);
    expect(new Set(files).size).toBe(files.length);
  });

  it("splits long lists into requests of at most 30 URLs", () => {
    const paths = Array.from({ length: 65 }, (_, i) => `/en/journal/a-${i}`);
    const bodies = purgeBodies(paths, cfg.siteUrl) as { files: string[] }[];
    expect(bodies.map((b) => b.files.length)).toEqual([URLS_PER_REQUEST, URLS_PER_REQUEST, 5]);
  });

  it("purges the whole zone when every page changed (menus, media)", () => {
    expect(purgeBodies(invalidationFor({ type: "nav" }).paths, cfg.siteUrl)).toEqual([{ purge_everything: true }]);
  });

  it("calls the zone purge endpoint with the purge token", async () => {
    const f = vi.fn(async () => ok());
    const r = await purgeCloudflare(["/en/faq"], cfg, f as unknown as typeof fetch);
    expect(r).toEqual({ ok: true, requests: 1 });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.cloudflare.com/client/v4/zones/zone123/purge_cache");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer tok");
    expect(JSON.parse(init.body as string)).toEqual({ files: ["https://hodahatem.example/en/faq"] });
  });

  it("retries once on a rate limit, then reports failure without throwing", async () => {
    const limited = () => new Response(JSON.stringify({ success: false, errors: [{ message: "rate limited" }] }), { status: 429 });
    const once = vi.fn().mockResolvedValueOnce(limited()).mockResolvedValueOnce(ok());
    expect(await purgeCloudflare(["/ar"], cfg, once as unknown as typeof fetch)).toEqual({ ok: true, requests: 2 });
    const always = vi.fn(async () => limited());
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await purgeCloudflare(["/ar"], cfg, always as unknown as typeof fetch);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/429.*rate limited/);
    expect(always).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it("a network error is retried once and then reported", async () => {
    const f = vi.fn(async () => { throw new Error("socket hang up"); });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await purgeCloudflare(["/ar"], cfg, f as unknown as typeof fetch);
    expect(r).toMatchObject({ ok: false, requests: 2 });
    spy.mockRestore();
  });
});
