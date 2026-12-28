/**
 * `sizes` per image slot (plan 4.6, Phase 8). Measured from the rendered layout at 375 to 1920 px
 * (for object-fit: cover the crop-adjusted width), so the browser picks the smallest srcset width
 * that still fills the slot. tests/unit/image-sizes.test.ts checks them against those measurements.
 * Used only when image transformations are on (srcset exists); otherwise the original is served.
 */
export const IMAGE_SIZES = {
  heroPhoto: "(max-width: 600px) 180vw, (max-width: 960px) 110vw, 50vw",
  heroMark: "(max-width: 960px) 75vw, 37vw",
  aboutPortrait: "(max-width: 960px) 145vw, (max-width: 1440px) 61vw, 870px",
  aboutSign: "44px",
  shotFigure: "(max-width: 600px) 112vw, (max-width: 960px) 90vw, (max-width: 1440px) 41vw, 590px",
  quizMark: "(max-width: 960px) 100vw, 880px",
  processFigure: "(max-width: 1440px) 38vw, 545px",
  journalFeature: "(max-width: 960px) 90vw, (max-width: 1440px) 47vw, 670px",
  beforeAfter: "(max-width: 960px) 90vw, (max-width: 1440px) 40vw, 560px",
  resultCard: "(max-width: 520px) 90vw, (max-width: 960px) 45vw, (max-width: 1440px) 30vw, 420px",
  resultFull: "(max-width: 860px) 94vw, 720px",
  navLogo: "104px",
  footerLogo: "128px",
  closingFace: "178px",
  bookingAside: "(max-width: 960px) 1px, 900px",
} as const;

export type ImageSlot = keyof typeof IMAGE_SIZES;

/** Candidate srcset widths; widths above the original are dropped and the original width added. */
export const IMAGE_WIDTHS = [96, 160, 256, 384, 512, 640, 828, 1080, 1280, 1600, 1920, 2400] as const;

export function srcsetWidths(originalWidth: number): number[] {
  if (!originalWidth) return [];
  return [...IMAGE_WIDTHS.filter((w) => w < originalWidth), originalWidth];
}
