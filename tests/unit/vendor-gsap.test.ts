import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { GSAP_BASE, GSAP_VERSION } from "@/components/features/motion";

/** Phase 8: GSAP is served from public/vendor (scripts/vendor/copy-gsap.mjs), not bundled. */
describe("vendored GSAP", () => {
  const installed = JSON.parse(fs.readFileSync("node_modules/gsap/package.json", "utf8")).version as string;
  it("the loader points at the installed version", () => expect(GSAP_VERSION).toBe(installed));
  it("the public copies are byte-identical to the installed package", () => {
    for (const f of ["gsap.min.js", "ScrollTrigger.min.js"]) {
      expect(fs.readFileSync(`public${GSAP_BASE}/${f}`).equals(fs.readFileSync(`node_modules/gsap/dist/${f}`))).toBe(true);
    }
  });
  it("no site code imports gsap at runtime (types only), so it never enters the bundle", () => {
    const files = fs.readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
    for (const f of files) {
      const code = fs.readFileSync(`src/${f}`, "utf8");
      expect(code, f).not.toMatch(/^\s*import\s+(?!type\b)[^;]*from\s+["']gsap(\/[^"']*)?["']/m);
      expect(code, f).not.toMatch(/(?<!typeof )import\(\s*["']gsap/);
    }
  });
});
