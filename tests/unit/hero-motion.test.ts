import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { heroTimeline } from "@/components/sections/Story";

/** Phase 8 (plan 1.11 T4): the reference's GSAP hero timeline, now CSS keyframes from first paint. */
describe("hero entrance", () => {
  it("start times follow the reference timeline for the number of lines", () => {
    // 2 lines (seed): lines end 1.4 s < photo 1.6 s; fades at 1.6 - 0.8; end 2.0; mark at 2.0 - 1.4.
    expect(heroTimeline(2)).toEqual({ "--c1-fade-at": "0.8s", "--c1-mark-at": "0.6s" });
    // 6 lines: lines end 1.2 + 0.6 = 1.8 s, so everything after them moves later.
    expect(heroTimeline(6)).toEqual({ "--c1-fade-at": "1s", "--c1-mark-at": "0.8s" });
  });

  it("the keyframes apply only when motion is allowed, so reduced motion and parity are unchanged", () => {
    const css = fs.readFileSync("src/styles/site.css", "utf8");
    const block = css.slice(css.indexOf("@media (prefers-reduced-motion: no-preference)"));
    const inside = block.slice(0, block.indexOf("\n  }\n"));
    for (const name of ["c1-hero-photo", "c1-rise", "c1-fade-up", "c1-mark-in"]) {
      expect(inside, name).toContain(`animation: ${name} `);
      expect(css.split(`animation: ${name} `).length - 1, name).toBe(1);
    }
    expect(css).not.toContain("data-motion-init");
  });
});
