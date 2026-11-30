import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { invalidationFor } from "@/server/revalidate/graph";
import { cloudflareImageUrl, nextOptimizerUrl } from "@/lib/image-loader";
import { ALL_PERMISSIONS, DEFAULT_ROLES, PERMISSIONS } from "@/server/rbac/permissions";
import { routes } from "@/lib/routes";
// @ts-expect-error plain ESM script without types
import { checkSql, checkDir } from "../../scripts/check-migrations.mjs";

describe("revalidation graph (plan 8.9)", () => {
  it("editing Elite Plus invalidates exactly the documented tags and URLs", () => {
    const inv = invalidationFor({
      type: "technique",
      key: "plus",
      slugs: { ar: "elite-plus", en: "elite-plus" },
      siblingSlugs: ["elite-shot", "elite-less", "elite-fit", "elite-tide"].map((s) => ({ ar: s, en: s })),
      linkedArticles: [{ id: "a1", slugs: { ar: "why-diets-fail", en: "why-diets-fail" } }],
      clinicSlugs: [{ ar: "tanta", en: "tanta" }],
    });
    expect(inv.tags).toEqual(["article:a1", "llms", "sitemap", "technique:plus", "techniques"]);
    for (const l of ["ar", "en"] as const) {
      expect(inv.paths).toEqual(expect.arrayContaining([
        `/${l}`, `/${l}/techniques`, `/${l}/techniques/compare`, `/${l}/techniques/which-elite-suits-me`, `/${l}/book`,
        `/${l}/techniques/elite-plus`, `/${l}/techniques/elite-shot`, `/${l}/journal/why-diets-fail`, `/${l}/clinics/tanta`,
      ]));
    }
    expect(inv.paths).toEqual(expect.arrayContaining(["/sitemap.xml", "/llms.txt", "/llms-full.txt"]));
  });
  it("site-wide changes purge all HTML", () => {
    expect(invalidationFor({ type: "settings" })).toEqual({ tags: ["settings"], paths: ["/*"] });
  });
});

describe("image loader (plan 8.6)", () => {
  it("builds Cloudflare transformation URLs", () => {
    expect(cloudflareImageUrl("https://media.example.com", { src: "media/ab12.png", width: 828 }))
      .toBe("https://media.example.com/cdn-cgi/image/width=828,quality=85,format=webp/media/ab12.png");
  });
  it("falls back to the built-in optimizer", () => {
    expect(nextOptimizerUrl("https://media.example.com", { src: "/media/ab12.png", width: 640 }))
      .toBe("/_next/image?url=https%3A%2F%2Fmedia.example.com%2Fmedia%2Fab12.png&w=640&q=85");
  });
});

describe("permissions (plan 9.3)", () => {
  it("default roles only use catalog permissions", () => {
    for (const r of DEFAULT_ROLES) for (const p of r.permissions) expect(PERMISSIONS).toHaveProperty(p);
  });
  it("only the Owner can edit roles; clinic staff cannot export, delete or see leads; least privilege", () => {
    const by = Object.fromEntries(DEFAULT_ROLES.map((r) => [r.key, new Set(r.permissions)]));
    expect(DEFAULT_ROLES.filter((r) => r.permissions.includes("role.edit")).map((r) => r.key)).toEqual(["owner"]);
    expect(by.owner!.size).toBe(ALL_PERMISSIONS.length);
    expect(by.clinic_staff!.has("booking.export")).toBe(false);
    expect(by.clinic_staff!.has("booking.delete")).toBe(false);
    expect([...by.clinic_staff!].some((p) => p.startsWith("lead."))).toBe(false);
    expect([...by.lead_handler!].some((p) => p.startsWith("booking."))).toBe(false);
    expect(by.viewer!.has("booking.view_pii")).toBe(false);
    expect([...by.editor!].some((p) => p.startsWith("user.") || p.startsWith("role.") || p.endsWith("view_pii"))).toBe(false);
  });
  it("every permission key used in src exists in the catalog", () => {
    const used = new Set<string>();
    const walk = (d: string): void => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) return walk(p);
      if (!/\.tsx?$/.test(e.name) || p.endsWith("permissions.ts")) return;
      for (const m of fs.readFileSync(p, "utf8").matchAll(/authorize\(\s*"([a-z_.]+)"/g)) used.add(m[1]!);
    });
    walk("src");
    for (const key of used) expect(PERMISSIONS).toHaveProperty(key);
  });
});

describe("routes", () => {
  it("builds the documented technique and pagination paths", () => {
    expect(routes.technique("ar", "elite-plus")).toBe("/ar/techniques/elite-plus");
    expect(routes.journal("en", 1)).toBe("/en/journal");
    expect(routes.journal("en", 3)).toBe("/en/journal/page/3");
    expect(routes.article("ar", "ليه-الرجيم")).toBe(`/ar/journal/${encodeURIComponent("ليه-الرجيم")}`);
  });
});

describe("migration guard (plan 7.6)", () => {
  it.each([
    "ALTER TABLE x DROP COLUMN y;",
    "TRUNCATE booking_request;",
    "DELETE FROM booking_request WHERE true;",
    "ALTER TABLE x ALTER COLUMN y SET DATA TYPE integer;",
    "DROP TABLE x;",
  ])("blocks %s without approval", (sql) => {
    expect(checkSql(sql).length).toBeGreaterThan(0);
    expect(checkSql(`-- approved-destructive: Owner 2026-10-13 cleanup approved in writing\n${sql}`)).toEqual([]);
  });
  it("allows additive migrations and append-only trigger definitions", () => {
    expect(checkSql("ALTER TABLE x ADD COLUMN y text;")).toEqual([]);
    expect(checkSql("CREATE TRIGGER t BEFORE UPDATE OR DELETE ON a FOR EACH ROW EXECUTE FUNCTION f();")).toEqual([]);
    expect(checkSql("CREATE TRIGGER t BEFORE TRUNCATE ON a FOR EACH STATEMENT EXECUTE FUNCTION f();")).toEqual([]);
  });
  it("the repository's migrations are clean", () => {
    expect(checkDir("drizzle")).toEqual([]);
  });
});
