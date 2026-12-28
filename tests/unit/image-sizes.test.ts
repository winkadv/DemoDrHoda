import { describe, expect, it } from "vitest";
import { IMAGE_SIZES, srcsetWidths, type ImageSlot } from "@/lib/image-sizes";
import { mediaImg } from "@/lib/media-url";
import { IMAGE_FORMAT, IMAGE_QUALITY } from "@/lib/image-loader";

/**
 * Phase 8 (plan 4.6): each slot's `sizes` must cover the width the slot really needs, without asking
 * for much more. MEASURED holds the CSS px each slot needed in the production layout (Playwright,
 * 2026-10-15; for object-fit: cover the crop-adjusted width). Remeasure when a slot's layout changes.
 */
const MEASURED: Record<ImageSlot, Record<number, number>> = {
  heroPhoto: { 375: 670, 414: 670, 768: 829, 1024: 500, 1280: 624, 1440: 702, 1920: 781 },
  heroMark: { 375: 278, 414: 306, 768: 568, 1024: 370, 1280: 462, 1440: 520, 1920: 693 },
  aboutPortrait: { 375: 536, 414: 596, 768: 1106, 1024: 618, 1280: 773, 1440: 869, 1920: 855 },
  aboutSign: { 375: 44, 1920: 44 },
  shotFigure: { 375: 419, 414: 466, 768: 691, 1024: 417, 1280: 521, 1440: 586, 1920: 582 },
  quizMark: { 375: 375, 414: 414, 768: 636, 1024: 877, 1280: 877, 1440: 877, 1920: 877 },
  processFigure: { 1024: 386, 1280: 483, 1440: 543, 1920: 535 },
  journalFeature: { 375: 335, 414: 373, 768: 691, 1024: 475, 1280: 593, 1440: 668, 1920: 663 },
  beforeAfter: { 375: 335, 414: 373, 768: 691, 1024: 391, 1280: 489, 1440: 550, 1920: 544 },
  resultCard: { 375: 333, 414: 371, 768: 336, 1024: 292, 1280: 365, 1440: 411, 1920: 411 },
  resultFull: { 375: 353, 414: 389, 768: 712, 1024: 712, 1280: 712, 1440: 712, 1920: 712 },
  navLogo: { 375: 103, 1920: 103 },
  footerLogo: { 375: 127, 1920: 127 },
  closingFace: { 375: 178, 1920: 178 },
  bookingAside: { 1024: 900, 1920: 900 },
};

/** The width a `sizes` attribute resolves to at a viewport width (max-width conditions, px/vw). */
function resolve(sizes: string, vw: number): number {
  for (const part of sizes.split(",").map((s) => s.trim())) {
    const m = part.match(/^\(max-width:\s*(\d+)px\)\s+(.+)$/);
    const value = m ? m[2]! : part;
    if (m && vw > Number(m[1])) continue;
    const n = parseFloat(value);
    return value.endsWith("vw") ? (n * vw) / 100 : n;
  }
  throw new Error(`no default in "${sizes}"`);
}

describe("image sizes per slot", () => {
  for (const [slot, widths] of Object.entries(MEASURED) as [ImageSlot, Record<number, number>][]) {
    it(`${slot}: covers the measured width at every viewport, at most 1.3x`, () => {
      for (const [vw, need] of Object.entries(widths)) {
        const got = resolve(IMAGE_SIZES[slot], Number(vw));
        expect(got, `${slot} at ${vw}px`).toBeGreaterThanOrEqual(need * 0.98);
        expect(got, `${slot} at ${vw}px`).toBeLessThanOrEqual(need * 1.3);
      }
    });
  }

  it("images are WebP at quality 90 (owner requirement, not to be lowered)", () => {
    expect(IMAGE_FORMAT).toBe("webp");
    expect(IMAGE_QUALITY).toBe(90);
  });

  it("srcset widths never exceed the original and always include it", () => {
    expect(srcsetWidths(1050)).toEqual([96, 160, 256, 384, 512, 640, 828, 1050]);
    expect(srcsetWidths(0)).toEqual([]);
  });

  it("without transformations only the original is used; with them, srcset and sizes", () => {
    const m = { key: "media/abc.png", width: 1400 };
    const prev = { t: process.env.IMAGE_TRANSFORMS, u: process.env.MEDIA_URL };
    process.env.MEDIA_URL = "https://media.example";
    try {
      delete process.env.IMAGE_TRANSFORMS;
      expect(mediaImg(m, "heroPhoto")).toEqual({ src: "https://media.example/media/abc.png" });
      process.env.IMAGE_TRANSFORMS = "cloudflare";
      const p = mediaImg(m, "heroPhoto");
      expect(p.src).toBe("https://media.example/cdn-cgi/image/width=1080,quality=90,format=webp/media/abc.png");
      expect(p.srcSet).toContain("https://media.example/cdn-cgi/image/width=1400,quality=90,format=webp/media/abc.png 1400w");
      expect(p.sizes).toBe(IMAGE_SIZES.heroPhoto);
      expect(mediaImg(undefined, "heroPhoto")).toEqual({});
      // Owner requirement (v0.11): every delivered variant is WebP at quality 90, never lower.
      for (const slot of Object.keys(IMAGE_SIZES) as ImageSlot[]) {
        const q = mediaImg(m, slot);
        for (const url of [q.src, ...q.srcSet!.split(", ").map((e) => e.split(" ")[0]!)]) expect(url).toMatch(/\/cdn-cgi\/image\/width=\d+,quality=90,format=webp\//);
      }
    } finally {
      if (prev.t === undefined) delete process.env.IMAGE_TRANSFORMS; else process.env.IMAGE_TRANSFORMS = prev.t;
      if (prev.u === undefined) delete process.env.MEDIA_URL; else process.env.MEDIA_URL = prev.u;
    }
  });
});
